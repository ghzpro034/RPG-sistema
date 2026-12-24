"use client";

import { Dices, ScrollText } from "lucide-react";
import { ALVO_PEDIDOS, useAvisos } from "@/components/ficha/avisos";
import { useFicha } from "@/components/ficha/contexto";
import { useRolador } from "@/components/ficha/rolador";
import { Button } from "@/components/ui/button";
import { textoDoPedido } from "@/lib/ficha-tipos";

// Os testes que o mestre pediu e ainda não foram rolados. Chegam ao vivo e somem quando o jogador rola
// (ou o mestre cancela). Com CD, o veredito sai na hora; com CD secreta, o jogador só vê se passou.
export function Pedidos() {
  const { morto, editando } = useFicha();
  const { responderPedido, rolando, reforcar } = useRolador();
  const { pedidos, relerPedidos } = useAvisos();

  if (morto || !pedidos.length) return null;

  return (
    <section id={ALVO_PEDIDOS} aria-label="Testes pedidos pelo mestre" className="flex scroll-mt-(--barra) flex-col gap-2">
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
              // relê na hora depois de rolar (sem esperar o tempo real)
              relerPedidos();
            }}>
            <Dices /> Rolar
          </Button>
        </div>
      ))}
    </section>
  );
}
