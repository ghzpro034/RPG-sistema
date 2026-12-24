-- O mestre redefine a senha de um jogador (pedido em 24/12). A troca é feita pelo servidor do app com a secret key;
-- quem decide se pode é o banco, perguntado com a sessão do próprio mestre (pode_redefinir_senha).
-- Junto, o dono de uma ficha passa a não mudar mais: o mestre conseguia trocar dono_id pela API e, assim, pôr a conta
-- de outra pessoa na mesa dele.
-- Rode inteiro no SQL Editor, antes de publicar o app. Pode rodar mais de uma vez e não muda nenhum dado.

-- ========== A FICHA NÃO TROCA DE DONO ==========
-- Nada no app muda o dono nem a mesa de origem de uma ficha. Gatilho próprio, para não mexer em aplicar_travas.
create or replace function public.travar_dono() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.dono_id is distinct from old.dono_id or new.campanha_id is distinct from old.campanha_id then
    raise exception 'Campo protegido';
  end if;
  return new;
end $$;

drop trigger if exists travar_dono on public.personagens;
create trigger travar_dono before update of dono_id, campanha_id on public.personagens
for each row execute function public.travar_dono();

-- ========== QUEM O MESTRE PODE REDEFINIR ==========
--   * a conta que este mestre criou (profiles.criado_por);
--   * a conta antiga, feita pelo próprio jogador (sem criado_por), que tem ficha numa mesa deste mestre
--     e não está em mesa nem tem ficha com nenhum outro mestre.
-- Nunca a própria conta nem a de quem é mestre de alguma mesa.
create or replace function public.pode_redefinir_senha(p_jogador uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles pr
    where pr.id = p_jogador
      and pr.id <> auth.uid()
      and not exists (select 1 from campanhas c where c.mestre_id = pr.id)
      and (
        pr.criado_por = auth.uid()
        or (
          pr.criado_por is null
          and exists (
            select 1 from personagens p
            join mesa_personagens mp on mp.personagem_id = p.id
            join campanhas c on c.id = mp.campanha_id
            where p.dono_id = pr.id and c.mestre_id = auth.uid()
          )
          and not exists (
            select 1 from personagens p
            join mesa_personagens mp on mp.personagem_id = p.id
            join campanhas c on c.id = mp.campanha_id
            where p.dono_id = pr.id and c.mestre_id <> auth.uid()
          )
          and not exists (
            select 1 from membros m
            join campanhas c on c.id = m.campanha_id
            where m.user_id = pr.id and c.mestre_id <> auth.uid()
          )
        )
      )
  );
$$;

revoke execute on function public.pode_redefinir_senha(uuid) from public, anon;
grant execute on function public.pode_redefinir_senha(uuid) to authenticated;

-- ========== CONFERÊNCIA (as duas linhas precisam dizer "ok") ==========
select 'o dono da ficha não muda' as item,
  case when exists (select 1 from pg_trigger where tgname = 'travar_dono' and tgrelid = 'public.personagens'::regclass)
    then 'ok' else 'FALTOU' end as situacao
union all
select 'quem o mestre pode redefinir',
  case when has_function_privilege('authenticated', 'public.pode_redefinir_senha(uuid)', 'execute')
    then 'ok' else 'FALTOU' end;
