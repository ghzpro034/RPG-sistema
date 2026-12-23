-- Quem cria o acesso do jogador é o mestre (decidido em 23/12).
-- A ficha nasce pelas mãos do mestre, junto com o e-mail e a senha; depois ele passa o acesso para o jogador.
--   * o servidor do app cria a conta com a secret key e grava em profiles.criado_por qual mestre criou
--   * criar_ficha_para: o mestre cria a ficha de um jogador dele (conta nova ou alguém que já joga com ele)
--   * o jogador não cria mais a própria ficha nem entra numa mesa por código de convite
-- A coluna campanhas.codigo_convite fica no banco, sem uso (o app publicado antes desta migration ainda a lê).

-- ========== QUEM CRIOU A CONTA ==========
alter table public.profiles add column criado_por uuid references public.profiles on delete set null;

-- cada um só muda o próprio nome; criado_por só o servidor grava, com a secret key
revoke update on public.profiles from anon, authenticated;
grant update (nome) on public.profiles to authenticated;

-- ========== A FICHA NASCE PELO MESTRE ==========
-- O mestre cria a ficha de um jogador nesta mesa. Vale para:
--   * a conta que este mestre acabou de criar (profiles.criado_por);
--   * quem já é jogador desta mesa e está sem ficha;
--   * quem já teve uma ficha numa mesa deste mestre (ex.: o personagem está no memorial).
create function public.criar_ficha_para(p_campanha uuid, p_dono uuid, p_nome text) returns uuid
language plpgsql security definer set search_path = public as $$
declare nome_limpo text := nullif(trim(p_nome), ''); nova uuid;
begin
  if not is_mestre(p_campanha) then raise exception 'Só o mestre desta mesa cria fichas'; end if;
  if nome_limpo is null then raise exception 'Dê um nome ao personagem'; end if;
  if not (
    exists (select 1 from profiles where id = p_dono and criado_por = auth.uid())
    or exists (select 1 from membros where campanha_id = p_campanha and user_id = p_dono and papel = 'player')
    or exists (select 1 from personagens p where p.dono_id = p_dono and is_mestre_do_personagem(p.id))
  ) then
    raise exception 'Este jogador não é da sua mesa: crie o acesso dele primeiro';
  end if;
  if exists (select 1 from personagens where dono_id = p_dono and morto_em is null) then
    raise exception 'Este jogador já tem um personagem vivo';
  end if;

  insert into membros (campanha_id, user_id, papel) values (p_campanha, p_dono, 'player')
  on conflict do nothing;
  -- os gatilhos da ficha criam os atributos e põem a ficha na mesa (mesa_personagens)
  insert into personagens (campanha_id, dono_id, nome) values (p_campanha, p_dono, nome_limpo)
  returning id into nova;
  return nova;
end $$;

revoke execute on function public.criar_ficha_para(uuid, uuid, text) from public, anon;
grant execute on function public.criar_ficha_para(uuid, uuid, text) to authenticated;

-- ========== FIM DO AUTOATENDIMENTO DO JOGADOR ==========
-- sem política de insert, ficha nova só nasce por criar_ficha_para
drop policy "criar ficha" on public.personagens;
-- ninguém mais entra numa mesa por código de convite
drop function public.entrar_campanha(text);
