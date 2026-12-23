-- A Sinergia passa a acompanhar o Nível Cósmico (pedido do mestre, 23/12). É um número só, o mesmo de antes:
--   * a ficha nasce com a Sinergia igual ao nível, e subir (ou descer) de nível soma a diferença
--   * ganhar (teste de Sinergia) e gastar mexem nesse número
--   * quando o mestre encerra o combate, a Sinergia de todos da mesa volta ao nível
-- Rode inteiro no SQL Editor, ANTES de publicar o app que usa a regra.

-- o nível é texto ("I", "II"… ou "2"); o que não der para ler vira nulo
create function public.nivel_numero(p_nivel text) returns int
language sql immutable set search_path = public as $$
  select coalesce(
    array_position(array['I','II','III','IV','V','VI','VII','VIII','IX','X',
                         'XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'], upper(trim(p_nivel))),
    case when trim(p_nivel) ~ '^\d{1,2}$' then trim(p_nivel)::int end
  );
$$;

create function public.sinergia_do_nivel() returns trigger
language plpgsql set search_path = public as $$
declare novo int; antigo int;
begin
  if tg_op = 'INSERT' then
    new.sinergia := coalesce(nivel_numero(new.nivel), new.sinergia);
  elsif new.nivel is distinct from old.nivel then
    novo := nivel_numero(new.nivel);
    if novo is null then raise exception 'Nível Cósmico: use I, II, III… ou um número'; end if;
    antigo := nivel_numero(old.nivel);
    new.sinergia := case when antigo is null then novo else greatest(0, new.sinergia + novo - antigo) end;
  end if;
  return new;
end $$;

-- os gatilhos rodam em ordem de nome: este vem depois de travas_nova_ficha, que zera a Sinergia
create trigger travas_sinergia_do_nivel before insert or update on public.personagens
for each row execute function public.sinergia_do_nivel();

revoke execute on function public.sinergia_do_nivel() from public, anon, authenticated;

-- igual à da correção da Mesa; no fim do combate a Sinergia volta ao nível
create or replace function public.definir_combate(p_campanha uuid, p_ativo boolean) returns void
language plpgsql security definer set search_path = public as $$
declare ja boolean;
begin
  if not is_mestre(p_campanha) then raise exception 'Só o mestre conduz o combate'; end if;
  select em_combate into ja from campanhas where id = p_campanha for update;
  if p_ativo and ja then return; end if;
  update campanhas set em_combate = p_ativo, combate_rodada = 1 where id = p_campanha;
  perform marcar_vez(p_campanha, 0);
  if ja and not p_ativo then
    update personagens p set sinergia = nivel_numero(p.nivel)
    where p.morto_em is null and p.sinergia <> nivel_numero(p.nivel)
      and p.id in (select personagem_id from mesa_personagens where campanha_id = p_campanha);
  end if;
end $$;

-- as fichas que já existem começam no nível (as do memorial ficam como estão)
update public.personagens set sinergia = public.nivel_numero(nivel)
where morto_em is null and sinergia <> public.nivel_numero(nivel);
