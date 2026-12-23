-- Um inventário só (pedido do mestre, 23/12): a ficha tem um total de espaços e qualquer item ocupa qualquer um,
-- não importa a raridade. Só o mestre muda o total.
-- As colunas espacos_comum/incomum/unico ficam no banco, sem uso: o app que está no ar ainda lê essas três.
-- Rode inteiro no SQL Editor, ANTES de publicar o app que usa a coluna.

alter table public.personagens add column espacos int not null default 7 check (espacos between 0 and 60);

-- as fichas que já existem ficam com a soma dos três (os gatilhos saem só aqui, para pegar também o memorial)
alter table public.personagens disable trigger user;
update public.personagens set espacos = espacos_comum + espacos_incomum + espacos_unico;
alter table public.personagens enable trigger user;

create function public.travar_espacos() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.espacos is distinct from old.espacos and not is_mestre_do_personagem(old.id) then
    raise exception 'Só o mestre altera os espaços do inventário';
  end if;
  return new;
end $$;

create trigger travar_espacos before update on public.personagens
for each row execute function public.travar_espacos();

revoke execute on function public.travar_espacos() from public, anon, authenticated;

-- igual à da Fase C, com o total no lugar da conta por raridade, e travando a ficha para dois envios
-- no mesmo instante não passarem do total
create or replace function public.entregar_item(p_personagem uuid, p_item uuid, p_qtd int default 1) returns void
language plpgsql security definer set search_path = public as $$
declare p personagens; existente inventario; ocupados int;
begin
  if not is_mestre_do_personagem(p_personagem) then raise exception 'Só o mestre entrega itens'; end if;
  select * into p from personagens where id = p_personagem for update;
  if p.morto_em is not null then raise exception 'Personagem morto não recebe itens'; end if;
  perform 1 from itens where id = p_item and mestre_id = auth.uid();
  if not found then raise exception 'Item não é do seu catálogo'; end if;
  if p_qtd < 1 then raise exception 'Quantidade inválida'; end if;
  select * into existente from inventario where personagem_id = p_personagem and item_id = p_item;
  if found then
    update inventario set quantidade = quantidade + p_qtd where id = existente.id;
  else
    select count(*) into ocupados from inventario where personagem_id = p_personagem;
    if ocupados >= p.espacos then
      raise exception 'Inventário cheio (% de % espaços)', ocupados, p.espacos;
    end if;
    insert into inventario (personagem_id, item_id, quantidade) values (p_personagem, p_item, p_qtd);
  end if;
end $$;
