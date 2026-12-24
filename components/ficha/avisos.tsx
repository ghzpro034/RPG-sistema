"use client";

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCombate } from "@/components/combate";
import { useFicha } from "@/components/ficha/contexto";
import { passoAtual, type EstadoCombate } from "@/lib/combate";
import type { PedidoTeste } from "@/lib/ficha-tipos";
import { createClient, nomeCanal } from "@/lib/supabase/client";

// O que o jogador precisa ver na hora: o teste que o mestre pediu e a vez dele no combate. Fica num lugar só
// porque a barra presa no topo mostra o aviso mesmo com a ficha rolada lá embaixo.

// os pontos da ficha para onde a barra leva
export const ALVO_PEDIDOS = "ficha-pedidos";
export const ALVO_COMBATE = "ficha-combate";

type Avisos = {
  combate: EstadoCombate | null;
  minhaVez: boolean;
  /** os testes pedidos que ainda não foram rolados */
  pedidos: PedidoTeste[];
  relerPedidos: () => void;
};

const AvisosContexto = createContext<Avisos | null>(null);

export function useAvisos() {
  const ctx = use(AvisosContexto);
  if (!ctx) throw new Error("useAvisos fora de <AvisosProvider>");
  return ctx;
}

// Android vibra; o iPhone não deixa um site vibrar
function vibrar() {
  navigator.vibrate?.([200, 100, 200]);
}

export function AvisosProvider({ campanhaAtual, children }: { campanhaAtual: string; children: React.ReactNode }) {
  const { personagem, morto } = useFicha();
  const supabase = useMemo(() => createClient(), []);
  const { estado, recarregar } = useCombate(campanhaAtual);
  const [pedidos, setPedidos] = useState<PedidoTeste[]>([]);

  // vibra só com o que chega depois da primeira leitura, não com o que já estava lá ao abrir a ficha
  const jaVistos = useRef<Set<string> | null>(null);
  // só a resposta da leitura mais nova vale (uma atrasada traria de volta um teste já rolado)
  const ultimaLeitura = useRef(0);
  const relerPedidos = useCallback(() => {
    const leitura = ++ultimaLeitura.current;
    void supabase
      .from("pedidos_teste")
      .select("*")
      .eq("personagem_id", personagem.id)
      .is("rolagem_id", null)
      .eq("cancelado", false)
      .order("created_at")
      .then(({ data, error }) => {
        if (leitura !== ultimaLeitura.current || error) return;
        const lista = (data ?? []) as PedidoTeste[];
        const vistos = jaVistos.current;
        if (vistos && lista.some((p) => !vistos.has(p.id))) vibrar();
        jaVistos.current = new Set(lista.map((p) => p.id));
        setPedidos(lista);
      });
  }, [supabase, personagem.id]);

  useEffect(() => {
    relerPedidos();
    const canal = supabase
      .channel(nomeCanal(`pedidos-${personagem.id}`))
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pedidos_teste", filter: `personagem_id=eq.${personagem.id}` },
        relerPedidos,
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [supabase, personagem.id, relerPedidos]);

  // o celular pausa o tempo real com a tela apagada ou noutro app: ao voltar, lê de novo
  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState !== "visible") return;
      relerPedidos();
      void recarregar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [relerPedidos, recarregar]);

  const minhaVez = !morto && Boolean(estado?.em_combate) && passoAtual(estado)?.personagem_id === personagem.id;

  const eraMinhaVez = useRef<boolean | null>(null);
  useEffect(() => {
    if (!estado) return;
    if (eraMinhaVez.current === false && minhaVez) vibrar();
    eraMinhaVez.current = minhaVez;
  }, [estado, minhaVez]);

  return (
    <AvisosContexto value={{ combate: estado, minhaVez, pedidos: morto ? [] : pedidos, relerPedidos }}>
      {children}
    </AvisosContexto>
  );
}
