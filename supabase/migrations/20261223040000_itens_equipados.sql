-- Itens equipados e efeitos que somam sozinhos na ficha (pedido do mestre, 23/12).
--   * três espaços: arma, armadura e acessório; o mestre escolhe no Catálogo o espaço de cada item
--   * o jogador equipa os próprios itens (o mestre também); item só muda a ficha enquanto equipado
--   * carta (arquétipo, habilidade...) muda a ficha enquanto estiver nela, sem equipar
--   * o efeito entra no próprio número da ficha (Proteção, Vida máx., PE máx., característica, bônus de D20):
--     o banco soma e tira só a diferença, então o que o mestre digitou à mão continua valendo
-- Rode inteiro no SQL Editor, ANTES de publicar o app que usa as colunas.

-- ========== COLUNAS ==========
-- formato dos efeitos: {"defesa": 2, "pe_max": 3, "social": 15, "d20:Força": 2}
create function public.bonus_ficha_valido(b jsonb) returns boolean
language sql immutable set search_path = public as $$
  select jsonb_typeof(b) = 'object' and not exists (
    select 1 from jsonb_each(b) e
    where not (e.key in ('defesa', 'vida_max', 'pe_max', 'vigor', 'mental', 'social') or e.key like 'd20:_%')
       or jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}') !~ '^-?\d{1,3}$'
  );
$$;

alter table public.itens
  add column equipa text check (equipa in ('arma', 'armadura', 'acessorio')),
  add column bonus_ficha jsonb not null default '{}' check (bonus_ficha_valido(bonus_ficha));
alter table public.cartas
  add column bonus_ficha jsonb not null default '{}' check (bonus_ficha_valido(bonus_ficha));
alter table public.inventario add column equipado boolean not null default false;
-- o que os itens e cartas já somaram nesta ficha: é o que sai quando o item é guardado
alter table public.personagens add column bonus_aplicado jsonb not null default '{}';

-- ========== TRAVAS ==========
-- ligado só enquanto o banco soma os efeitos: equipar um item não esbarra nas travas de Vida máx., PE e características
create function public.em_bonus() returns boolean
language sql stable set search_path = public as $$
  select coalesce(current_setting('grimorio.bonus', true), '') = 'on';
$$;

-- igual à da Fase C; só as três travas acima passam a aceitar a soma dos efeitos
create or replace function public.aplicar_travas() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.morto_em is not null and new.morto_em is not null then
    raise exception 'Personagem morto: a ficha é só leitura';
  end if;
  if not is_mestre_do_personagem(old.id) then
    if new.morto_em is distinct from old.morto_em or new.epitafio is distinct from old.epitafio then
      raise exception 'Só o mestre decide a morte';
    end if;
    if new.travas is distinct from old.travas then
      raise exception 'Só o mestre altera as travas';
    end if;
    if new.dono_id <> old.dono_id or new.campanha_id <> old.campanha_id then
      raise exception 'Campo protegido';
    end if;
    if coalesce((old.travas->>'vida_max')::boolean, true) and not em_bonus() and new.vida_max <> old.vida_max then
      raise exception 'Vida máxima travada pelo mestre';
    end if;
    -- PE só muda pelo Reforçar/Refazer/cartas (em_rpc) enquanto a trava "pe" estiver ligada
    if coalesce((old.travas->>'pe')::boolean, true) and not em_rpc() and not em_bonus()
       and (new.pe <> old.pe or new.pe_max <> old.pe_max) then
      raise exception 'PE travado pelo mestre';
    end if;
    if coalesce((old.travas->>'atributos')::boolean, true) and not em_bonus()
       and (new.vigor, new.mental, new.social) is distinct from (old.vigor, old.mental, old.social) then
      raise exception 'Características travadas pelo mestre';
    end if;
    if (new.limiar_instavel, new.limite_congelado, new.raca)
       is distinct from (old.limiar_instavel, old.limite_congelado, old.raca) then
      raise exception 'Só o mestre altera os limites e a raça';
    end if;
    if new.caminho is distinct from old.caminho then
      raise exception 'Só o mestre altera o Caminho';
    end if;
    if (new.espacos_comum, new.espacos_incomum, new.espacos_unico)
       is distinct from (old.espacos_comum, old.espacos_incomum, old.espacos_unico) then
      raise exception 'Só o mestre altera os espaços do inventário';
    end if;
    if old.enganou_morte and not new.enganou_morte then
      raise exception 'Só o mestre devolve o Enganar a morte';
    end if;
  end if;
  new.vida := least(new.vida, new.vida_max);
  new.pe := least(new.pe, new.pe_max);
  new.updated_at := now();
  return new;
end $$;

create function public.travar_bonus_aplicado() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.bonus_aplicado is distinct from old.bonus_aplicado and not em_bonus() then
    raise exception 'Os efeitos de itens e cartas são calculados pelo sistema';
  end if;
  return new;
end $$;

create trigger travar_bonus_aplicado before update on public.personagens
for each row execute function public.travar_bonus_aplicado();

-- ========== A CONTA ==========
-- soma o que vale agora (itens equipados + cartas) e aplica na ficha a diferença para o que já estava somado
create function public.recalcular_bonus(p_personagem uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  p personagens; total jsonb; aplicado jsonb; antes jsonb; k text; delta int; v int; novo int; lo int; hi int;
  ficha jsonb;
begin
  select * into p from personagens where id = p_personagem for update;
  -- ficha do memorial não muda; volta a ser calculada se o personagem voltar
  if not found or p.morto_em is not null then return; end if;

  select coalesce(jsonb_object_agg(chave, soma), '{}') into total
  from (
    select e.key as chave, sum(e.value::int)::int as soma
    from (
      select i.bonus_ficha from inventario inv join itens i on i.id = inv.item_id
      where inv.personagem_id = p.id and inv.equipado and inv.quantidade > 0
      union all
      select c.bonus_ficha from personagem_cartas pc join cartas c on c.id = pc.carta_id
      where pc.personagem_id = p.id
    ) fontes, jsonb_each_text(fontes.bonus_ficha) e
    group by e.key
    having sum(e.value::int) <> 0
  ) somas;
  antes := p.bonus_aplicado;
  if total = antes then return; end if;

  perform set_config('grimorio.bonus', 'on', true);
  aplicado := total;
  ficha := jsonb_build_object('defesa', p.defesa, 'vida_max', p.vida_max, 'pe_max', p.pe_max,
                              'vigor', p.vigor, 'mental', p.mental, 'social', p.social);

  for k in select jsonb_object_keys(antes || total) loop
    delta := coalesce((total->>k)::int, 0) - coalesce((antes->>k)::int, 0);
    continue when delta = 0;

    if k like 'd20:%' then
      select bonus into v from atributos where personagem_id = p.id and nome = substr(k, 5);
      continue when v is null;
      lo := -20; hi := 20;
    else
      v := (ficha->>k)::int;
      lo := case k when 'vida_max' then 1 else 0 end;
      hi := case when k in ('vigor', 'mental', 'social') then 100 else 9999 end;
    end if;

    novo := greatest(lo, least(hi, v + delta));
    -- bateu no teto: guarda só o que entrou, para tirar exatamente isso depois
    if delta > 0 and novo < v + delta then
      aplicado := jsonb_set(aplicado, array[k], to_jsonb(coalesce((antes->>k)::int, 0) + greatest(0, novo - v)));
    end if;

    if k like 'd20:%' then
      update atributos set bonus = novo where personagem_id = p.id and nome = substr(k, 5);
    else
      ficha := jsonb_set(ficha, array[k], to_jsonb(novo));
    end if;
  end loop;

  update personagens set
    defesa = (ficha->>'defesa')::int, vida_max = (ficha->>'vida_max')::int, pe_max = (ficha->>'pe_max')::int,
    vigor = (ficha->>'vigor')::int, mental = (ficha->>'mental')::int, social = (ficha->>'social')::int,
    bonus_aplicado = aplicado
  where id = p.id;
  perform set_config('grimorio.bonus', '', true);
end $$;

-- ========== QUANDO A CONTA MUDA ==========
-- um item por espaço: equipar tira o que estava lá
create function public.equipar_no_espaco() returns trigger
language plpgsql security definer set search_path = public as $$
declare espaco text;
begin
  if new.quantidade = 0 then new.equipado := false; end if;
  if not new.equipado then return new; end if;
  if tg_op = 'UPDATE' then
    if old.equipado and new.item_id = old.item_id then return new; end if;
  end if;
  select equipa into espaco from itens where id = new.item_id;
  if espaco is null then raise exception 'Este item não se equipa'; end if;
  -- trava a ficha: dois toques ao mesmo tempo não equipam dois itens no mesmo espaço
  perform 1 from personagens where id = new.personagem_id and morto_em is null for update;
  if not found then raise exception 'Personagem morto: a ficha é só leitura'; end if;
  update inventario inv set equipado = false from itens i
  where i.id = inv.item_id and i.equipa = espaco and inv.equipado
    and inv.personagem_id = new.personagem_id and inv.id <> new.id;
  return new;
end $$;

create trigger equipar_no_espaco before insert or update on public.inventario
for each row execute function public.equipar_no_espaco();

create function public.bonus_mudou_na_ficha() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    perform recalcular_bonus(old.personagem_id);
  else
    perform recalcular_bonus(new.personagem_id);
  end if;
  return null;
end $$;

create trigger bonus_do_inventario after insert or delete or update of equipado, quantidade, item_id on public.inventario
for each row execute function public.bonus_mudou_na_ficha();
create trigger bonus_das_cartas after insert or delete on public.personagem_cartas
for each row execute function public.bonus_mudou_na_ficha();

-- o mestre muda um item ou uma carta no Catálogo: as fichas que usam se ajustam
create function public.bonus_mudou_no_catalogo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'itens' then
    -- mudou de espaço: guarda o item, para não sobrar dois no mesmo lugar
    if new.equipa is distinct from old.equipa then
      update inventario set equipado = false where item_id = new.id and equipado;
    else
      perform recalcular_bonus(personagem_id) from inventario where item_id = new.id and equipado;
    end if;
  else
    perform recalcular_bonus(personagem_id) from personagem_cartas where carta_id = new.id;
  end if;
  return null;
end $$;

create trigger bonus_do_item after update of equipa, bonus_ficha on public.itens
for each row when (old.equipa is distinct from new.equipa or old.bonus_ficha is distinct from new.bonus_ficha)
execute function public.bonus_mudou_no_catalogo();
create trigger bonus_da_carta after update of bonus_ficha on public.cartas
for each row when (old.bonus_ficha is distinct from new.bonus_ficha)
execute function public.bonus_mudou_no_catalogo();

create function public.bonus_na_volta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform recalcular_bonus(new.id);
  return null;
end $$;

create trigger bonus_na_volta after update of morto_em on public.personagens
for each row when (old.morto_em is not null and new.morto_em is null)
execute function public.bonus_na_volta();

-- o histórico da Mesa mostra quem equipou o quê
create function public.registrar_equipado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into alteracoes (campanha_id, personagem_id, autor_id, tabela, campo, de, para)
  select p.campanha_id, p.id, auth.uid(), 'inventario', i.nome,
         case when old.equipado then 'equipado' else 'guardado' end,
         case when new.equipado then 'equipado' else 'guardado' end
  from personagens p, itens i
  where p.id = new.personagem_id and i.id = new.item_id;
  return null;
end $$;

create trigger log_equipado after update on public.inventario
for each row when (old.equipado is distinct from new.equipado)
execute function public.registrar_equipado();

revoke execute on function
  public.travar_bonus_aplicado(), public.recalcular_bonus(uuid), public.equipar_no_espaco(),
  public.bonus_mudou_na_ficha(), public.bonus_mudou_no_catalogo(), public.bonus_na_volta(), public.registrar_equipado()
from public, anon, authenticated;

-- ========== ARQUÉTIPOS DO COMPÊNDIO ==========
-- os números que o texto das próprias cartas diz
create function public.bonus_do_compendio(p_arte text) returns jsonb
language sql immutable set search_path = public as $$
  select case p_arte
    when 'arquetipo-criador' then '{"d20:Criar": 2}'::jsonb
    when 'arquetipo-rebelde' then '{"d20:Sorte": 2}'::jsonb
    when 'arquetipo-bobo-da-corte' then '{"d20:Sorte": 2}'::jsonb
    when 'arquetipo-explorador' then '{"d20:Vasculhar": 2, "d20:Percepção": 2}'::jsonb
    when 'arquetipo-orfao' then '{"d20:Resistência": 2}'::jsonb
    when 'arquetipo-amante' then '{"social": 15}'::jsonb
  end;
$$;

create function public.bonus_da_carta_nova() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.bonus_ficha = '{}' then
    new.bonus_ficha := coalesce(bonus_do_compendio(new.arte), '{}');
  end if;
  return new;
end $$;

create trigger bonus_da_carta_nova before insert or update of arte on public.cartas
for each row execute function public.bonus_da_carta_nova();

-- as cartas que já estão no catálogo (e, pelo gatilho acima, as fichas que já as têm)
update public.cartas set bonus_ficha = public.bonus_do_compendio(arte)
where public.bonus_do_compendio(arte) is not null;
