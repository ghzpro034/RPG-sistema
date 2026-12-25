-- Anotações do jogador: várias notas (título e texto) em cada ficha, numa aba própria.
-- O dono da ficha escreve, edita e apaga; o mestre de qualquer mesa da ficha só lê (pedido de 25/12).
-- Os outros jogadores não veem nada. Ficha no memorial: as notas ficam, só para leitura.
-- Pode rodar mais de uma vez; termina com uma conferência em que todas as linhas precisam dizer "ok".

create table if not exists public.anotacoes (
  id uuid primary key default gen_random_uuid(),
  personagem_id uuid not null references public.personagens on delete cascade,
  titulo text not null default '' check (char_length(titulo) <= 120),
  texto text not null default '' check (char_length(texto) <= 20000),
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
create index if not exists anotacoes_personagem on public.anotacoes (personagem_id, atualizada_em desc);
alter table public.anotacoes enable row level security;

-- só o dono escreve, e só com a ficha viva
create or replace function public.pode_escrever_anotacao(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from personagens where id = p and dono_id = auth.uid() and morto_em is null);
$$;

drop policy if exists "ler anotacoes" on public.anotacoes;
create policy "ler anotacoes" on public.anotacoes for select to authenticated
  using (pode_editar_ficha(personagem_id));  -- o dono ou o mestre de uma mesa da ficha

drop policy if exists "criar anotacao" on public.anotacoes;
create policy "criar anotacao" on public.anotacoes for insert to authenticated
  with check (pode_escrever_anotacao(personagem_id));

drop policy if exists "editar anotacao" on public.anotacoes;
create policy "editar anotacao" on public.anotacoes for update to authenticated
  using (pode_escrever_anotacao(personagem_id)) with check (pode_escrever_anotacao(personagem_id));

drop policy if exists "apagar anotacao" on public.anotacoes;
create policy "apagar anotacao" on public.anotacoes for delete to authenticated
  using (pode_escrever_anotacao(personagem_id));

-- a nota não muda de ficha; as datas são do banco; até 100 notas por ficha (o plano grátis agradece)
create or replace function public.anotacao_datas() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from anotacoes where personagem_id = new.personagem_id) >= 100 then
      raise exception 'Limite de 100 anotações por ficha';
    end if;
    new.criada_em := now();
  else
    new.personagem_id := old.personagem_id;
    new.criada_em := old.criada_em;
  end if;
  new.atualizada_em := now();
  return new;
end $$;

drop trigger if exists anotacao_datas on public.anotacoes;
create trigger anotacao_datas before insert or update on public.anotacoes
for each row execute function public.anotacao_datas();

revoke all on public.anotacoes from anon;
grant select, insert, update, delete on public.anotacoes to authenticated;
revoke execute on function public.pode_escrever_anotacao(uuid), public.anotacao_datas() from public, anon;
grant execute on function public.pode_escrever_anotacao(uuid) to authenticated;

notify pgrst, 'reload schema';

-- ========== CONFERÊNCIA (todas as linhas precisam dizer "ok") ==========
select item, case when existe then 'ok' else 'FALTANDO' end as situacao from (values
  ('tabela anotacoes', to_regclass('public.anotacoes') is not null),
  ('RLS ligado', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.anotacoes')), false)),
  ('regras ler, criar, editar e apagar', (select count(*) from pg_policies where schemaname = 'public' and tablename = 'anotacoes') = 4),
  ('gatilho das datas e do limite', exists (select 1 from pg_trigger where tgname = 'anotacao_datas' and tgrelid = to_regclass('public.anotacoes'))),
  ('quem pode escrever', to_regprocedure('public.pode_escrever_anotacao(uuid)') is not null),
  ('fechada para quem não entrou', not has_table_privilege('anon', 'public.anotacoes', 'select'))
) as conferencia(item, existe);
