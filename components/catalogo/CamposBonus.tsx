"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CHAVES_DE_BONUS, nomeDoBonus, type BonusFicha } from "@/lib/ficha-tipos";

const CAMPO = "h-10 pointer-coarse:h-11 rounded-lg border border-input bg-input/30 px-2.5 text-lg";

// O que o item ou a carta soma na ficha. Vai no formulário como JSON, no campo "bonus_ficha".
export function CamposBonus({ inicial, quando }: { inicial: BonusFicha; quando: string }) {
  const [linhas, setLinhas] = useState(() =>
    Object.entries(inicial).map(([chave, valor], n) => ({ id: n, chave, valor: String(valor) })),
  );
  const [proximo, setProximo] = useState(linhas.length);
  const livres = CHAVES_DE_BONUS.filter((c) => !linhas.some((l) => l.chave === c));
  const bonus = Object.fromEntries(
    linhas.map((l) => [l.chave, Math.max(-999, Math.min(999, Math.round(Number(l.valor) || 0)))]).filter(([, v]) => v !== 0),
  );

  const mudar = (id: number, patch: { chave?: string; valor?: string }) =>
    setLinhas((atual) => atual.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  return (
    <fieldset className="flex min-w-0 flex-col gap-2 rounded-lg border border-ouro/40 p-3">
      <legend className="px-1 font-rotulo text-xs tracking-[0.2em] text-ouro uppercase">Soma na ficha</legend>
      <p className="text-base leading-snug text-muted-foreground">{quando}</p>
      <input type="hidden" name="bonus_ficha" value={JSON.stringify(bonus)} />
      {/* no celular o nome do efeito fica numa linha só dele: ao lado do número ele ficava cortado */}
      {linhas.map((l) => (
        <div key={l.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            aria-label="O que soma"
            value={l.chave}
            onChange={(e) => mudar(l.id, { chave: e.target.value })}
            className={`${CAMPO} w-full min-w-0 sm:w-0 sm:flex-1`}
          >
            {[l.chave, ...livres].map((c) => (
              <option key={c} value={c}>{nomeDoBonus(c)}</option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <Input
              aria-label={`Quanto soma em ${nomeDoBonus(l.chave)}`}
              type="number"
              value={l.valor}
              onChange={(e) => mudar(l.id, { valor: e.target.value })}
              className="h-10 min-w-0 flex-1 text-lg sm:w-20 sm:flex-none md:text-lg"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="pointer-coarse:size-11"
              aria-label={`Tirar ${nomeDoBonus(l.chave)}`}
              onClick={() => setLinhas((atual) => atual.filter((x) => x.id !== l.id))}
            >
              <X />
            </Button>
          </div>
        </div>
      ))}
      {livres.length > 0 && (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="self-start"
          onClick={() => {
            setLinhas((atual) => [...atual, { id: proximo, chave: livres[0], valor: "1" }]);
            setProximo(proximo + 1);
          }}
        >
          <Plus /> Somar algo
        </Button>
      )}
    </fieldset>
  );
}
