"use client";

import { ChevronDown, Crosshair, Shield, Swords, Zap } from "lucide-react";
import { cn } from "cn";
import { useState } from "react";
import { ALVO_COMBATE, useAvisos } from "@/components/ficha/avisos";
import { useFicha } from "@/components/ficha/contexto";
import { BotoesDeDano } from "@/components/ficha/Dano";
import { useRolador } from "@/components/ficha/rolador";
import { Button } from "@/components/ui/button";
import { NOME_GRUPO, passoAtual } from "@/lib/combate";
import type { Atributo, ItemInventario } from "@/lib/ficha-tipos";

// Aparece na ficha só durante o combate da mesa: o grupo, de quem é a vez e as ações de combate.
export function Combate({ atributos, inventario }: { atributos: Atributo[]; inventario: ItemInventario[] }) {
  const { personagem, morto, editando } = useFicha();
  const { combate: estado, minhaVez } = useAvisos();
  const { rolarTiro, rolarD20, recuperarFoco, rolando } = useRolador();
  const [armaAberta, setArmaAberta] = useState<string | null>(null);
  if (!estado?.em_combate || morto) return null;

  const grupo = estado.grupos[personagem.id];
  const passo = passoAtual(estado);
  const resistencia = atributos.find((a) => a.nome === "Resistência");
  const semAcao = rolando || editando;
  // o que dá para usar agora: o equipado e o que não se equipa (o que o mestre ainda não marcou como arma)
  const comDano = inventario.filter((i) => i.item.dano);
  const armas = comDano
    .filter((i) => i.quantidade > 0 && (i.equipado || !i.item.equipa))
    .sort((a, b) => Number(b.equipado) - Number(a.equipado));

  return (
    <section
      id={ALVO_COMBATE}
      className={cn(
        "moldura-carta flex scroll-mt-(--barra) flex-col gap-4 rounded-xl p-4 transition-colors",
        minhaVez ? "bg-ouro/10 text-ouro" : "bg-card text-white/40",
      )}
      aria-label="Combate"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-foreground">
        <h2 className="flex items-center gap-2 text-2xl">
          <Swords className="size-5 text-instavel" aria-hidden /> Combate
          <span className="font-rotulo text-sm tracking-[0.2em] text-muted-foreground uppercase">Rodada {estado.rodada}</span>
        </h2>
        <span className="font-rotulo text-sm tracking-[0.2em] uppercase">
          {grupo ? NOME_GRUPO[grupo] : <span className="text-muted-foreground">Fora dos grupos</span>}
        </span>
      </div>

      {/* de quem é a vez, em letra grande quando é a sua */}
      <p role="status" aria-live="polite" className={cn("text-foreground", minhaVez ? "text-2xl text-ouro" : "text-lg")}>
        {minhaVez ? (
          <span className="font-heading">É a sua vez! 1 ação principal e 1 secundária.</span>
        ) : passo ? (
          <>
            Vez {passo.personagem_id ? "de " : "do "}
            <b className={passo.personagem_id ? "" : "text-instavel"}>{passo.personagem_id ? passo.nome : "inimigo"}</b>
          </>
        ) : (
          <span className="text-muted-foreground">O mestre ainda não montou os grupos.</span>
        )}
      </p>

      <div className="grid grid-cols-2 gap-2 text-foreground sm:grid-cols-4">
        <Button variant="outline" size="lg" className="h-12" disabled={semAcao} onClick={() => rolarTiro(false)}>
          <Crosshair /> Atirar D8
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="h-12"
          disabled={semAcao}
          onClick={() => rolarTiro(true)}
          title="Atirador focado ou arma avançada: sem chance de erro"
        >
          <Crosshair /> Atirar D6
        </Button>
        {resistencia && (
          <Button
            variant="outline"
            size="lg"
            className="h-12"
            disabled={semAcao}
            onClick={() => rolarD20(resistencia.id)}
            title="Reação: D20 de Resistência. Passou: o dano cai pela metade"
          >
            <Shield /> Defender
          </Button>
        )}
        <Button
          variant="outline"
          size="lg"
          className="h-12"
          disabled={semAcao || personagem.pe >= personagem.pe_max}
          onClick={recuperarFoco}
          title="+2 PE. Fica vulnerável (sem redução de dano) e sem ação secundária até o próximo turno"
        >
          <Zap /> Recuperar Foco
        </Button>
      </div>
      {/* o dano logo abaixo do tiro: no celular o inventário fica várias telas abaixo */}
      {armas.length > 0 ? (
        // cada arma abre ao toque: com os botões todos à mostra, o painel empurrava o resto da ficha
        <ul className="flex flex-col text-foreground" aria-label="Dano das armas">
          {armas.map(({ id, item }) => (
            <li key={id} className="border-t border-border">
              <button
                type="button"
                aria-expanded={armaAberta === id}
                onClick={() => setArmaAberta(armaAberta === id ? null : id)}
                className="flex min-h-12 w-full items-center gap-3 rounded-md py-1 text-left"
              >
                <span className="min-w-0 flex-1 text-lg leading-tight break-words">{item.nome}</span>
                <span className="font-bold text-instavel tabular-nums">{item.dano}</span>
                <ChevronDown
                  className={cn("size-5 shrink-0 text-muted-foreground transition-transform", armaAberta === id && "rotate-180")}
                  aria-hidden
                />
              </button>
              {armaAberta === id && (
                <div className="flex flex-col gap-2 pb-3">
                  {item.efeito && <p className="font-heading text-base text-ouro">{item.efeito}</p>}
                  <BotoesDeDano inventarioId={id} dano={item.dano!} desabilitado={editando} />
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        comDano.length > 0 && (
          <p className="text-base leading-snug text-muted-foreground">
            Nenhuma arma equipada. Equipe no Inventário para rolar o dano daqui.
          </p>
        )
      )}

      <p className="text-base leading-snug text-muted-foreground">
        Defender rola o D20 de Resistência. Recuperar Foco dá +2 PE, mas deixa vulnerável até o próximo turno.
      </p>
    </section>
  );
}
