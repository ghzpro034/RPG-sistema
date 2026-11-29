"use client";

import { Dices, ScrollText } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFicha } from "@/components/ficha/contexto";
import { useRolador } from "@/components/ficha/rolador";
import { Button } from "@/components/ui/button";
import { textoDoPedido, type PedidoTeste } from "@/lib/ficha-tipos";
import { createClient, nomeCanal } from "@/lib/supabase/client";

// Os testes que o mestre pediu e ainda não foram rolados. Chegam ao vivo e somem quando o jogador rola
// (ou o mestre cancela). Com CD, o veredito sai na hora; com CD secreta, o jogador só vê se passou.
export function Pedidos() {
  const { personagem, morto, editando } = useFicha();
  const { responderPedido, rolando, reforcar } = useRolador();
  const supabase = useMemo(() => createClient(), []);
  const [pedidos, setPedidos] = useState<PedidoTeste[]>([]);
  // relê na hora depois de rolar (sem esperar o tempo real)
  const reler = useRef<() => void>(() => {});

  useEffect(() => {
    let ativo = true;
    const ler = () =>
      supabase
        .from("pedidos_teste")
        .select("*")
        .eq("personagem_id", personagem.id)
        .is("rolagem_id", null)
        .eq("cancelado", false)
        .order("created_at")
        .then(({ data }) => ativo && setPedidos((data ?? []) as PedidoTeste[]));
    reler.current = () => void ler();
    void ler();
    const canal = supabase
      .channel(nomeCanal(`pedidos-${personagem.id}`))
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos_teste", filter: `personagem_id=eq.${personagem.id}` }, () =>
        void ler(),
      )
      .subscribe();
    return () => {
      ativo = false;
      void supabase.removeChannel(canal);
    };
  }, [supabase, personagem.id]);

  if (morto || !pedidos.length) return null;

  return (
    <section aria-label="Testes pedidos pelo mestre" className="flex flex-col gap-2">
      {pedidos.map((p) => (
        <div
          key={p.id}
          role="status"
          className="moldura-carta flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ouro/10 p-4 text-ouro motion-safe:animate-entrar"
        >
          <div className="min-w-0 text-foreground">
            <p className="flex items-center gap-2 font-rotulo text-xs tracking-[0.2em] text-ouro uppercase">
              <ScrollText className="size-4" aria-hidden /> O mestre pede
            </p>
            <p className="text-xl">{textoDoPedido(p)}</p>
            {reforcar && <p className="text-sm text-ouro">Com o Reforço armado: 2 dados.</p>}
          </div>
          <Button size="lg" className="h-12 font-heading text-lg" disabled={rolando || editando} onClick={async () => {
              await responderPedido(p);
              reler.current();
            }}>
            <Dices /> Rolar
          </Button>
        </div>
      ))}
    </section>
  );
}
