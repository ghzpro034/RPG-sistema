-- O mestre passa a poder mudar o limite de Ferido de cada ficha (pedido do mestre, 23/12).
--   * limiar_ferido nulo = automático, como antes: Ferido abaixo de 50% da vida máxima
--   * com número: Ferido abaixo dele (Instável continua com o limiar próprio; Estável é o que sobra acima)
--   * só o mestre muda; Recuperar Foco passa a usar o mesmo limite
-- Rode inteiro no SQL Editor, ANTES de publicar o app que usa a coluna.

alter table public.personagens add column limiar_ferido int check (limiar_ferido >= 0);

-- gatilho próprio: uma reescrita de aplicar_travas não leva a regra junto
create function public.travar_limiar_ferido() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.limiar_ferido is distinct from old.limiar_ferido and not is_mestre_do_personagem(old.id) then
    raise exception 'Só o mestre altera os limites';
  end if;
  return new;
end $$;

create trigger travar_limiar_ferido before update on public.personagens
for each row execute function public.travar_limiar_ferido();

revoke execute on function public.travar_limiar_ferido() from public, anon, authenticated;

-- igual à da Fase D, só o limite de Ferido muda
create or replace function public.recuperar_foco(p_personagem uuid, p_campanha uuid default null) returns usos_carta
language plpgsql security definer set search_path = public as $$
declare p personagens; ganho int; u usos_carta;
begin
  p := personagem_que_rola(p_personagem);
  if p.vida <= 0 then raise exception 'Morrendo não age';
  elsif p.vida < p.limiar_instavel then raise exception 'Instável só faz ações simples: não recupera foco';
  elsif p.vida < coalesce(p.limiar_ferido, ceil(p.vida_max / 2.0)) and not tem_carta_arte(p.id, 'arquetipo-orfao') then
    raise exception 'Ferido não recupera foco';
  end if;
  ganho := least(2, p.pe_max - p.pe);
  if ganho <= 0 then raise exception 'O PE já está no máximo'; end if;

  perform set_config('grimorio.rpc', 'on', true);
  update personagens set pe = pe + ganho where id = p.id;
  perform set_config('grimorio.rpc', '', true);

  -- na Mesa, o ganho aparece como custo negativo
  insert into usos_carta (campanha_id, personagem_id, nome, tipo, custo_pe)
  values (mesa_da_rolagem(p, p_campanha), p.id, 'Recuperar Foco', 'acao', -ganho)
  returning * into u;
  return u;
end $$;
