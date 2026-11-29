-- Julgar o D20 e pedir teste com CD (auditoria da Mesa, 29/11).
--   * rolagens ganham veredito (passou?) e a CD quando ela é visível; o D100 continua com `sucesso`
--   * o mestre julga um D20 com ✓/✗ (julgar_rolagem) e o jogador vê o veredito ao vivo
--   * o mestre pede um teste a um ou mais personagens (pedir_teste): D20 de uma especialização, com ou sem CD,
--     ou D100 de uma característica. O jogador vê o pedido na ficha e rola (responder_pedido); com CD, o veredito
--     sai na hora: total (dado + bônus) >= CD passa (empate passa, como no D100; decidido em 29/11)
--   * CD secreta: o jogador não vê o número, só se passou. Ela fica em pedidos_cd_secreta, que só o mestre lê
--     (o RLS não esconde colunas)

-- ========== ROLAGENS ==========
alter table public.rolagens add column cd int check (cd between 1 and 60);
alter table public.rolagens add column veredito boolean;

-- ========== PEDIDOS DE TESTE ==========
create table public.pedidos_teste (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas on delete cascade,
  personagem_id uuid not null references public.personagens on delete cascade,
  dado text not null check (dado in ('d20', 'd100')),
  -- D20: o nome da especialização; D100: vigor, mental ou social
  alvo text not null,
  -- a CD visível (nula se não tiver CD ou se for secreta)
  cd int check (cd between 1 and 60),
  cd_secreta boolean not null default false,
  rolagem_id uuid references public.rolagens on delete set null,
  cancelado boolean not null default false,
  created_at timestamptz default now()
);
create index pedidos_teste_abertos on public.pedidos_teste (personagem_id) where rolagem_id is null and not cancelado;
alter table public.rolagens add column pedido_id uuid references public.pedidos_teste on delete set null;

create table public.pedidos_cd_secreta (
  pedido_id uuid primary key references public.pedidos_teste on delete cascade,
  cd int not null check (cd between 1 and 60)
);

alter table public.pedidos_teste enable row level security;
alter table public.pedidos_cd_secreta enable row level security;
create policy "ler pedidos de teste" on public.pedidos_teste for select
  using (is_mestre(campanha_id) or pode_editar_ficha(personagem_id));
create policy "mestre le cd secreta" on public.pedidos_cd_secreta for select
  using (exists (select 1 from pedidos_teste t where t.id = pedido_id and is_mestre(t.campanha_id)));
-- escrita só pelas funções abaixo
revoke insert, update, delete on public.pedidos_teste, public.pedidos_cd_secreta from anon, authenticated;
revoke all on public.pedidos_teste, public.pedidos_cd_secreta from anon;
grant select on public.pedidos_teste, public.pedidos_cd_secreta to authenticated;
alter publication supabase_realtime add table public.pedidos_teste;

-- a CD que vale (a visível ou a secreta) e o veredito por ela: total >= CD passa
create function public.cd_do_pedido(p_pedido uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(t.cd, s.cd) from pedidos_teste t left join pedidos_cd_secreta s on s.pedido_id = t.id where t.id = p_pedido;
$$;

-- mestre: pede um teste a um ou mais personagens da mesa
create function public.pedir_teste(
  p_campanha uuid, p_personagens uuid[], p_dado text, p_alvo text, p_cd int default null, p_cd_secreta boolean default false
) returns setof pedidos_teste
language plpgsql security definer set search_path = public as $$
declare alvo_id uuid; novo pedidos_teste;
begin
  if not is_mestre(p_campanha) then raise exception 'Só o mestre pede testes'; end if;
  if p_dado not in ('d20', 'd100') then raise exception 'Dado inválido'; end if;
  if p_dado = 'd100' and p_alvo not in ('vigor', 'mental', 'social') then raise exception 'Característica inválida'; end if;
  if p_dado = 'd100' and p_cd is not null then raise exception 'O D100 não usa CD: passa tirando até o valor da característica'; end if;
  if p_cd is not null and p_cd not between 1 and 60 then raise exception 'CD fora do limite (1 a 60)'; end if;
  if p_cd_secreta and p_cd is null then raise exception 'Para a CD ser secreta, informe a CD'; end if;
  if coalesce(array_length(p_personagens, 1), 0) = 0 then raise exception 'Escolha quem vai rolar'; end if;

  foreach alvo_id in array p_personagens loop
    if not exists (
      select 1 from mesa_personagens mp join personagens p on p.id = mp.personagem_id
      where mp.campanha_id = p_campanha and mp.personagem_id = alvo_id and p.morto_em is null
    ) then raise exception 'Personagem fora desta mesa (ou no memorial)'; end if;
    if p_dado = 'd20' and not exists (select 1 from atributos where personagem_id = alvo_id and nome = p_alvo) then
      raise exception 'Especialização % não existe nessa ficha', p_alvo;
    end if;
    insert into pedidos_teste (campanha_id, personagem_id, dado, alvo, cd, cd_secreta)
    values (p_campanha, alvo_id, p_dado, p_alvo, case when p_cd_secreta then null else p_cd end, p_cd_secreta)
    returning * into novo;
    if p_cd_secreta then insert into pedidos_cd_secreta (pedido_id, cd) values (novo.id, p_cd); end if;
    return next novo;
  end loop;
end $$;

-- mestre: desiste de um pedido que ainda não foi rolado
create function public.cancelar_pedido(p_pedido uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t pedidos_teste;
begin
  select * into t from pedidos_teste where id = p_pedido;
  if not found or not is_mestre(t.campanha_id) then raise exception 'Só o mestre cancela pedidos'; end if;
  update pedidos_teste set cancelado = true where id = p_pedido and rolagem_id is null;
end $$;

-- jogador (ou mestre): rola o teste pedido; com CD, o veredito sai na hora
create function public.responder_pedido(p_pedido uuid, p_reforcar boolean default false) returns rolagens
language plpgsql security definer set search_path = public as $$
declare t pedidos_teste; r rolagens; atributo_id uuid; cd_vale int;
begin
  select * into t from pedidos_teste where id = p_pedido for update;
  if not found then raise exception 'Pedido não encontrado'; end if;
  if t.cancelado then raise exception 'O mestre cancelou esse pedido'; end if;
  if t.rolagem_id is not null then raise exception 'Esse teste já foi rolado'; end if;

  if t.dado = 'd20' then
    select id into atributo_id from atributos where personagem_id = t.personagem_id and nome = t.alvo;
    if atributo_id is null then raise exception 'Especialização % não existe nessa ficha', t.alvo; end if;
    r := rolar_d20(atributo_id, p_reforcar, t.campanha_id);   -- confere dono/mestre, morte e o PE do Reforçar
  else
    r := rolar_d100(t.personagem_id, t.alvo, p_reforcar, t.campanha_id);
  end if;

  cd_vale := cd_do_pedido(t.id);
  update rolagens set
    pedido_id = t.id,
    cd = t.cd,
    veredito = case when t.dado = 'd100' then r.sucesso
                    when cd_vale is not null then r.resultado + r.bonus >= cd_vale end
  where id = r.id
  returning * into r;
  update pedidos_teste set rolagem_id = r.id where id = t.id;
  return r;
end $$;

-- mestre: julga um D20 (✓ passou, ✗ não passou, nulo desfaz). Vale também para mudar o veredito da CD.
create function public.julgar_rolagem(p_rolagem uuid, p_passou boolean) returns rolagens
language plpgsql security definer set search_path = public as $$
declare r rolagens;
begin
  select * into r from rolagens where id = p_rolagem for update;
  if not found or not is_mestre(r.campanha_id) then raise exception 'Só o mestre julga as rolagens'; end if;
  if r.dado <> 'd20' then raise exception 'Só o D20 é julgado pelo mestre'; end if;
  update rolagens set veredito = p_passou where id = r.id returning * into r;
  return r;
end $$;

-- Refazer: o veredito acompanha o dado novo (pela CD do pedido; sem CD, o mestre julga de novo)
create or replace function public.refazer(p_rolagem_id uuid) returns rolagens
language plpgsql security definer set search_path = public as $$
declare r rolagens; p personagens; d int[]; faces int; cd_vale int;
begin
  select * into r from rolagens where id = p_rolagem_id for update;
  if not found then raise exception 'Rolagem não encontrada'; end if;
  if r.dado = 'dano' then raise exception 'O dano não se refaz'; end if;
  p := personagem_que_rola(r.personagem_id);
  if p.pe < 2 then raise exception 'PE insuficiente para refazer'; end if;
  perform gastar_pe(p.id, 2);

  faces := case r.dado when 'd20' then 20 when 'tiro' then r.alvo else 100 end;
  d := jogar_dados(faces, case when r.reforcado then 2 else 1 end);
  update rolagens
     set dados = d,
         resultado = case r.dado when 'd20' then (select max(x) from unnest(d) x)
                                 when 'tiro' then d[1]
                                 else (select min(x) from unnest(d) x) end,
         refeitos = refeitos + 1,
         modificadores = case when 'Refeito' = any(modificadores) then modificadores
                              else array_append(modificadores, 'Refeito') end
   where id = r.id
  returning * into r;

  cd_vale := case when r.pedido_id is not null then cd_do_pedido(r.pedido_id) end;
  update rolagens set veredito = case
      when r.dado = 'd100' and r.pedido_id is not null then r.sucesso
      when r.dado = 'd20' and cd_vale is not null then r.resultado + r.bonus >= cd_vale
      else null
    end
  where id = r.id
  returning * into r;
  return r;
end $$;

revoke execute on function public.cd_do_pedido(uuid) from public, anon, authenticated;
revoke execute on function public.pedir_teste(uuid, uuid[], text, text, int, boolean), public.cancelar_pedido(uuid),
  public.responder_pedido(uuid, boolean), public.julgar_rolagem(uuid, boolean), public.refazer(uuid) from public, anon;
grant execute on function public.pedir_teste(uuid, uuid[], text, text, int, boolean), public.cancelar_pedido(uuid),
  public.responder_pedido(uuid, boolean), public.julgar_rolagem(uuid, boolean), public.refazer(uuid) to authenticated;
