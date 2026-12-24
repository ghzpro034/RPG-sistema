-- Reinstala a limpeza de imagens (migration 20261030100000_limpeza_imagens). No teste logado de 23/12, o banco
-- de produção não tinha a tabela imagens_descartadas nem as funções imagens_para_apagar e pode_descartar_imagem:
-- a Mesa chamava a limpeza e recebia 404, e as imagens trocadas ficavam acumulando no Storage. Pela tabela de
-- migrations ela tinha sido rodada; o mais provável é que tenha dado erro no meio e o SQL Editor desfez tudo.
-- Esta versão pode rodar mais de uma vez sem erro (cria só o que falta e refaz o resto) e termina mostrando o que
-- ficou no banco. Rode inteiro no SQL Editor. Não apaga nenhuma imagem: só o mestre apaga, quando abre a Mesa ou o
-- Catálogo, e só as que estão sem uso há mais de 1 hora.

-- ========== LIMITE ==========
-- o app já comprime tudo para WebP de ~150 KB; o bucket passa a recusar o resto, mesmo vindo direto da API
update storage.buckets
set file_size_limit = 1048576, allowed_mime_types = array['image/webp']
where id = 'imagens';

-- ========== FILA DE DESCARTE ==========
create table if not exists public.imagens_descartadas (
  caminho text primary key,
  mestre_id uuid not null references public.profiles on delete cascade,
  em timestamptz not null default now()
);
alter table public.imagens_descartadas enable row level security;
-- sem políticas: ninguém lê nem escreve direto, só pelas funções abaixo
revoke all on public.imagens_descartadas from anon, authenticated;

-- uma imagem está em uso se algum retrato, item ou carta aponta para ela
create or replace function public.imagem_em_uso(alvo text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from personagens where retrato_path = alvo)
      or exists (select 1 from itens where imagem_path = alvo)
      or exists (select 1 from cartas where imagem_path = alvo);
$$;

-- mesa apagada: as fichas somem junto e ninguém mais é mestre da pasta, então anota os arquivos antes
create or replace function public.descartar_imagens_da_mesa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into imagens_descartadas (caminho, mestre_id)
  select o.name, old.mestre_id from storage.objects o
  where o.bucket_id = 'imagens' and split_part(o.name, '/', 1) = old.id::text
  on conflict (caminho) do nothing;
  return old;
end $$;

drop trigger if exists descartar_imagens_da_mesa on public.campanhas;
create trigger descartar_imagens_da_mesa before delete on public.campanhas
for each row execute function public.descartar_imagens_da_mesa();

-- Devolve ao mestre as imagens dele que podem ser apagadas. Pega as órfãs das pastas dele (o catálogo
-- e as mesas que ele mestra): retrato trocado, ficha/item/carta apagados, envio que não chegou a ser salvo.
-- Só as com mais de 1 hora, para não pegar um envio que ainda vai ser salvo.
create or replace function public.imagens_para_apagar() returns text[]
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid();
begin
  -- o vazio vai como '{}': a forma "array" com colchetes vazios fazia o SQL Editor cortar o script no meio da
  -- função, e foi isso que derrubou a migration de 30/10
  if eu is null then return '{}'::text[]; end if;

  insert into imagens_descartadas (caminho, mestre_id)
  select o.name, eu from storage.objects o
  where o.bucket_id = 'imagens'
    and o.created_at < now() - interval '1 hour'
    and (split_part(o.name, '/', 1) = eu::text
         or split_part(o.name, '/', 1) in (select id::text from campanhas where mestre_id = eu))
    and not imagem_em_uso(o.name)
  on conflict (caminho) do nothing;

  -- tira da fila o que já saiu do Storage (ou voltou a ser usado)
  delete from imagens_descartadas d
  where d.mestre_id = eu
    and (imagem_em_uso(d.caminho)
         or not exists (select 1 from storage.objects o where o.bucket_id = 'imagens' and o.name = d.caminho));

  return coalesce((select array_agg(d.caminho) from imagens_descartadas d where d.mestre_id = eu), '{}'::text[]);
end $$;

-- o Storage pede ver e apagar; vale só para o que está na fila do próprio mestre e não está em uso
create or replace function public.pode_descartar_imagem(alvo text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from imagens_descartadas d where d.caminho = alvo and d.mestre_id = auth.uid())
     and not imagem_em_uso(alvo);
$$;

drop policy if exists "mestre ve imagens descartadas" on storage.objects;
create policy "mestre ve imagens descartadas" on storage.objects for select to authenticated
  using (bucket_id = 'imagens' and pode_descartar_imagem(name));

drop policy if exists "mestre apaga imagens descartadas" on storage.objects;
create policy "mestre apaga imagens descartadas" on storage.objects for delete to authenticated
  using (bucket_id = 'imagens' and pode_descartar_imagem(name));

revoke execute on function public.imagem_em_uso(text), public.descartar_imagens_da_mesa(),
  public.imagens_para_apagar(), public.pode_descartar_imagem(text) from public, anon, authenticated;
grant execute on function public.imagens_para_apagar(), public.pode_descartar_imagem(text) to authenticated;

-- o PostgREST passa a enxergar as funções novas na hora
notify pgrst, 'reload schema';

-- ========== CONFERÊNCIA ==========
-- o resultado deve mostrar as 8 linhas com "ok"
select item, case when existe then 'ok' else 'FALTANDO' end as situacao from (values
  ('tabela imagens_descartadas', to_regclass('public.imagens_descartadas') is not null),
  ('função imagem_em_uso', to_regprocedure('public.imagem_em_uso(text)') is not null),
  ('função imagens_para_apagar', to_regprocedure('public.imagens_para_apagar()') is not null),
  ('função pode_descartar_imagem', to_regprocedure('public.pode_descartar_imagem(text)') is not null),
  ('gatilho ao apagar mesa', exists (select 1 from pg_trigger where tgname = 'descartar_imagens_da_mesa')),
  ('regra ver descartadas', exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'mestre ve imagens descartadas')),
  ('regra apagar descartadas', exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'mestre apaga imagens descartadas')),
  ('bucket só WebP até 1 MB', exists (select 1 from storage.buckets where id = 'imagens' and file_size_limit = 1048576 and allowed_mime_types = array['image/webp']))
) as conferencia(item, existe);
