"use client";

import { Skull } from "lucide-react";
import { cn } from "cn";
import { useState } from "react";
import { useFicha } from "@/components/ficha/contexto";
import { Button } from "@/components/ui/button";
import type { Carta } from "@/lib/ficha-tipos";

// "engana a morte", "enganar a morte"… escrito nos efeitos da carta
const ENGANA_A_MORTE = /engan\p{L}*\s+a\s+morte/iu;

// "Engana a morte 1 vez": não é de todos, só de quem tem uma carta que diz isso (ex.: Agraciado).
// O player marca que usou; só o mestre devolve.
export function EnganarMorte({ cartas }: { cartas: Carta[] }) {
  const { personagem, souMestre, salvar, morto } = useFicha();
  const [confirmando, setConfirmando] = useState(false);
  const usado = personagem.enganou_morte;
  if (!cartas.some((c) => c.efeitos.some((e) => ENGANA_A_MORTE.test(e)))) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
      <Skull className={cn("size-6", usado ? "text-muted-foreground/50" : "text-ouro")} aria-hidden />
      <p className={cn("flex-1 text-lg", usado && "text-muted-foreground line-through")}>Engana a morte 1 vez.</p>
      {morto ? null : usado ? (
        souMestre ? (
          <Button variant="outline" size="lg" onClick={() => salvar({ enganou_morte: false })}>
            Devolver o uso
          </Button>
        ) : (
          <span className="text-base text-muted-foreground">Já usado</span>
        )
      ) : confirmando ? (
        <Button
          variant="destructive"
          size="lg"
          onClick={() => {
            setConfirmando(false);
            void salvar({ enganou_morte: true });
          }}
          onBlur={() => setConfirmando(false)}
        >
          Confirmar: usei
        </Button>
      ) : (
        <Button variant="outline" size="lg" onClick={() => setConfirmando(true)}>
          Usar
        </Button>
      )}
    </div>
  );
}
