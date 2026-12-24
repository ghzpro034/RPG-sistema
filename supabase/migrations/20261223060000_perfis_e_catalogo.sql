-- Fecha os dois vazamentos que a sessão simulada de 23/12 deixou abertos:
--   * qualquer conta logada (e o /cadastro é aberto) listava o nome de todos os perfis. Agora cada um lê o próprio
--     perfil, o de quem está numa mesa com ele e, para o mestre, o dos jogadores que ele criou ou que têm ficha
--     numa mesa dele (inclusive no memorial, quando o jogador já saiu da mesa)
--   * o jogador lia pela API todas as cartas do catálogo do mestre e via as imagens de itens e cartas que não tem.
--     Agora lê só as cartas do baralho dele, e as imagens só dos itens do inventário e das cartas do baralho dele.
--     O mestre continua lendo e escrevendo o catálogo inteiro (políticas "mestre cartas" e "mestre itens")
-- Rode inteiro no SQL Editor. Não muda nenhum dado e não depende de publicar o app.

-- ========== PERFIS ==========
create function public.pode_ver_perfil(p_perfil uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_perfil = auth.uid()
    -- está numa mesa junto (o mestre também é membro da mesa dele)
    or exists (
      select 1 from membros eu join membros outro on outro.campanha_id = eu.campanha_id
      where eu.user_id = auth.uid() and outro.user_id = p_perfil
    )
    -- o mestre que criou o acesso
    or exists (select 1 from profiles pr where pr.id = p_perfil and pr.criado_por = auth.uid())
    -- o mestre de uma mesa onde está (ou esteve, no memorial) uma ficha desse jogador
    or exists (
      select 1 from personagens p
      join mesa_personagens mp on mp.personagem_id = p.id
      join campanhas c on c.id = mp.campanha_id
      where p.dono_id = p_perfil and c.mestre_id = auth.uid()
    );
$$;

drop policy "ler perfis" on public.profiles;
create policy "ler perfis de quem joga junto" on public.profiles for select to authenticated
  using (pode_ver_perfil(id));

-- ========== CARTAS ==========
drop policy "ler cartas" on public.cartas;
create policy "ler cartas do baralho" on public.cartas for select to authenticated
  using (exists (
    select 1 from personagem_cartas pc
    where pc.carta_id = cartas.id and pode_editar_ficha(pc.personagem_id)
  ));

-- ========== IMAGENS ==========
-- Catálogo ({mestre}/{itens|cartas}/...): o mestre vê tudo o que é dele; os outros, só a imagem de um item do
-- inventário ou de uma carta do baralho de uma ficha que podem abrir. A comparação é pelo caminho inteiro, como na
-- limpeza de imagens (sem storage.foldername dentro da função: isso já deu erro de RLS).
-- O parâmetro vai como $1: "caminho" também é uma coluna de cartas (o Caminho da carta) e tomaria o lugar dele.
create or replace function public.pode_ver_catalogo(caminho text) returns boolean
language sql stable security definer set search_path = public as $$
  select split_part($1, '/', 2) in ('itens', 'cartas') and (
    split_part($1, '/', 1) = auth.uid()::text
    or exists (
      select 1 from itens it join inventario i on i.item_id = it.id
      where it.imagem_path = $1 and pode_editar_ficha(i.personagem_id)
    )
    or exists (
      select 1 from cartas k join personagem_cartas pc on pc.carta_id = k.id
      where k.imagem_path = $1 and pode_editar_ficha(pc.personagem_id)
    )
  );
$$;

-- A regra mais antiga ({mesa}/...) deixava qualquer membro da mesa ler tudo o que estivesse na pasta dela, inclusive
-- imagens de itens e cartas do formato antigo. Agora vale só para os retratos; no resto da pasta, só o mestre da
-- mesa (as imagens de itens e cartas do jogador continuam pela regra do catálogo acima, pelo caminho inteiro).
drop policy "membros leem imagens" on storage.objects;
create policy "membros leem retratos" on storage.objects for select to authenticated
  using (bucket_id = 'imagens' and split_part(name, '/', 2) = 'retratos' and is_membro_pasta(name));
create policy "mestre le a pasta da mesa" on storage.objects for select to authenticated
  using (bucket_id = 'imagens' and is_mestre_pasta(name));

revoke execute on function public.pode_ver_perfil(uuid) from public, anon;
grant execute on function public.pode_ver_perfil(uuid) to authenticated;
