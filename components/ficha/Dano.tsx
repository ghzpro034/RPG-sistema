"use client";

import { Dices } from "lucide-react";
import { useRolador } from "@/components/ficha/rolador";
import { Button } from "@/components/ui/button";
import { facesDoDano } from "@/lib/combate";

// O dado de dano de um item: normal, perna (desvantagem) ou cabeça (crítico, o máximo).
// Aparece no item do inventário e, durante o combate, no painel de combate.
export function BotoesDeDano({
  inventarioId,
  dano,
  desabilitado,
}: {
  inventarioId: string;
  dano: string;
  desabilitado?: boolean;
}) {
  const { rolarDano, rolando } = useRolador();
  const parado = rolando || desabilitado;
  const faces = facesDoDano(dano);

  return (
    <div className="flex flex-wrap gap-2 text-foreground">
      <Button variant="outline" size="lg" className="h-11" disabled={parado} onClick={() => rolarDano(inventarioId, "normal", faces)}>
        <Dices /> Dano {dano}
      </Button>
      <Button
        variant="ghost"
        size="lg"
        className="h-11"
        disabled={parado}
        onClick={() => rolarDano(inventarioId, "desvantagem", faces)}
        title="Tiro na perna: rola duas vezes e vale o menor"
      >
        Desvantagem
      </Button>
      <Button
        variant="ghost"
        size="lg"
        className="h-11 text-ouro"
        disabled={parado}
        onClick={() => rolarDano(inventarioId, "critico", faces)}
        title="Tiro na cabeça: dano máximo"
      >
        Crítico
      </Button>
    </div>
  );
}
