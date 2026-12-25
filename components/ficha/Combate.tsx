"use client";

import { ChevronDown, Crosshair, Shield, Swords, Zap } from "lucide-react";
import { cn } from "cn";
import { useState } from "react";
import { ALVO_COMBATE, useAvisos } from "@/components/ficha/avisos";
import { useFicha } from "@/components/ficha/contexto";
import { BotoesDeDano } from "@/components/ficha/Dano";
import { Resultado, detalheDe, rotuloDe, useRolador } from "@/components/ficha/rolador";
import { Button } from "@/components/ui/button";
import { NOME_GRUPO, passoAtual } from "@/lib/combate";
import { estadoDe, motivoSemFoco } from "@/lib/estado";
import type { Atributo, Carta, ItemInventario } from "@/lib/ficha-tipos";

// Aparece na ficha só durante o combate da mesa: o grupo, de quem é a vez e as ações de combate.
export function Combate({
  atributos,
  inventario,
  cartas,
}: {
  atributos: Atributo[];
  inventario: ItemInventario[];
  cartas: Carta[];
}) {
  const { personagem, morto, editando } = useFicha();
  const { combate: estado, minhaVez } = useAvisos();
  const { rolarTiro, rolarD20, recuperarFoco, rolando, historico } = useRolador();
  const [armaAberta, setArmaAberta] = useState<string | null>(null);
  if (!estado?.em_combate || morto) return null;

  const grupo = estado.grupos[personagem.id];
  const passo = passoAtual(estado);
  const resistencia = atributos.find((a) => a.nome === "Resistência");
  const semAcao = rolando || editando;
  const semFoco = motivoSemFoco(
    estadoDe(personagem.vida, personagem.vida_max, personagem.limiar_instavel, personagem.limiar_ferido),
    personagem.pe,
    personagem.pe_max,
    cartas.some((c) => c.arte === "arquetipo-orfao"),
  );
  const ultima = historico[0];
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
          >
            <Shield /> Defender
          </Button>
        )}
        <Button
          variant="outline"
          size="lg"
          className="h-12"
          disabled={semAcao || semFoco !== null}
          onClick={recuperarFoco}
          aria-describedby="combate-foco"
        >
          <Zap /> Recuperar Foco
        </Button>
      </div>
      {/* o painel do resultado fecha sozinho; aqui o último número continua à vista */}
      {ultima && (
        <p className="flex flex-wrap items-baseline gap-x-2 text-base text-foreground">
          <span className="font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase">Última rolagem</span>
          <span className="font-bold">{ultima.atributo}</span>
          <Resultado rolagem={ultima} className="text-xl leading-none" />
          <span className="text-muted-foreground">
            {[rotuloDe(ultima), detalheDe(ultima)].filter(Boolean).join(" · ")}
          </span>
        </p>
      )}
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

      {/* escrito, e não ao passar o mouse: no celular não há como passar o mouse */}
      <ul className="flex flex-col gap-1 text-base leading-snug text-muted-foreground">
        <li>
          <b className="text-foreground">Atirar D6:</b> atirador focado ou arma avançada, sem chance de erro. Nos outros
          casos, D8.
        </li>
        <li>
          <b className="text-foreground">Defender:</b> D20 de Resistência; se passar, o dano cai pela metade.
        </li>
        <li id="combate-foco">
          <b className="text-foreground">Recuperar Foco:</b>{" "}
          {semFoco ? (
            <span className="text-ferido">{semFoco}</span>
          ) : (
            "+2 PE, mas fica vulnerável e sem ação secundária até o próximo turno."
          )}
        </li>
      </ul>
    </section>
  );
}
