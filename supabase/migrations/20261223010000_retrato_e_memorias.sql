-- Duas falhas de permissão achadas numa sessão simulada (23/12):
--   * o jogador conseguia apagar ou trocar o retrato_path da própria ficha direto pela API (a tela não oferece),
--     e a limpeza de imagens apagava o arquivo que ficou "sem uso". A regra estava em aplicar_travas desde 30/10 e
--     se perdeu quando a Fase A reescreveu a função. Agora fica num gatilho próprio, que outra reescrita não leva
--   * o jogador lia o catálogo inteiro do mestre e o texto das memórias ainda bloqueadas. Agora lê só os itens que
--     estão no inventário dele e só as memórias que o mestre desbloqueou
-- Rode inteiro no SQL Editor. Não muda nenhum dado e não depende de publicar o app.

-- ========== RETRATO ==========
create function public.travar_retrato() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.retrato_path is distinct from old.retrato_path and not is_mestre_do_personagem(old.id) then
    raise exception 'Só o mestre troca o retrato';
  end if;
  return new;
end $$;

create trigger travar_retrato before update on public.personagens
for each row execute function public.travar_retrato();

revoke execute on function public.travar_retrato() from public, anon, authenticated;

-- ========== ITENS E MEMÓRIAS ==========
-- O mestre continua lendo e escrevendo tudo do catálogo dele pelas políticas "mestre itens" e
-- "mestre memorias do item"; as duas abaixo são o que vale para os outros.
drop policy "ler itens" on public.itens;
create policy "ler itens do inventario" on public.itens for select to authenticated
  using (exists (
    select 1 from inventario i
    where i.item_id = itens.id and pode_editar_ficha(i.personagem_id)
  ));

drop policy "ler memorias do item" on public.memorias_item;
create policy "ler memorias desbloqueadas" on public.memorias_item for select to authenticated
  using (exists (
    select 1 from inventario i
    where i.item_id = memorias_item.item_id
      and i.memorias_desbloqueadas >= memorias_item.ordem
      and pode_editar_ficha(i.personagem_id)
  ));
