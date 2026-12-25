"use client";

import { Flag, HeartPulse, Minus, Plus, Snowflake, Sparkles, X } from "lucide-react";
import { cn } from "cn";
import { useState } from "react";
import { Contador, Travado } from "@/components/ficha/campos";
import { useFicha } from "@/components/ficha/contexto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EFEITO_DO_ESTADO, bandeiraDoEstado, corDoEstado, estadoDe, fundoDoEstado, limiteDeFerido, type Estado } from "@/lib/estado";
import { nivelEmNumero, textoDoBonus, type Personagem } from "@/lib/ficha-tipos";

// Ferido abaixo de 50% da vida (ou do número que o mestre pôs); Instável tem limiar próprio; Morrendo em 0.
const LEGENDA: { estado: Estado; limite: (p: Personagem) => string }[] = [
  { estado: "Estável", limite: (p) => `${limiteDeFerido(p.vida_max, p.limiar_ferido)} ou mais` },
  { estado: "Ferido", limite: (p) => `menos de ${limiteDeFerido(p.vida_max, p.limiar_ferido)}` },
  { estado: "Instável", limite: (p) => `menos de ${p.limiar_instavel}` },
  { estado: "Morrendo", limite: () => "0" },
];

function Rotulo({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("font-rotulo text-xs tracking-[0.25em] uppercase", className)}>{children}</span>
  );
}

// Dano ou cura de uma vez: 12 de dano eram 12 toques no −.
function DigitarVida() {
  const { personagem: p, salvar } = useFicha();
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState("");

  function fechar() {
    setValor("");
    setAberto(false);
  }
  function aplicar(sinal: 1 | -1) {
    const quanto = Math.floor(Number(valor));
    if (!(quanto > 0)) return;
    void salvar({ vida: Math.max(0, Math.min(p.vida_max, p.vida + sinal * quanto)) });
    fechar();
  }

  if (!aberto) {
    return (
      <Button variant="outline" size="lg" className="h-11 self-start" onClick={() => setAberto(true)}>
        Digitar dano ou cura
      </Button>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        aplicar(-1); // o Enter vale como dano, o caso comum
      }}
    >
      <Input
        type="number"
        inputMode="numeric"
        min={1}
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        aria-label="Quanto de vida"
        placeholder="Quanto?"
        autoFocus
        className="h-11 w-24 text-center font-heading text-xl md:text-xl"
      />
      {/* o vermelho cheio: o "destructive" do tema é tão claro que parecia desligado */}
      <Button type="submit" size="lg" className="h-11 bg-sangue text-white hover:bg-sangue/80">
        Tirar
      </Button>
      <Button type="button" variant="outline" size="lg" className="h-11" onClick={() => aplicar(1)}>
        Curar
      </Button>
      <Button type="button" variant="ghost" size="icon-lg" aria-label="Cancelar" onClick={fechar}>
        <X />
      </Button>
    </form>
  );
}

// Coluna da esquerda da ficha: vida, estado, corrupção e congelado. children (o combate) entra logo abaixo da vida.
export function Vitais({ id, children }: { id?: string; children?: React.ReactNode }) {
  const { personagem: p, editando, travado, salvarDepois, morto, souMestre } = useFicha();
  const estado = estadoDe(p.vida, p.vida_max, p.limiar_instavel, p.limiar_ferido);
  // limites do estado e do frio: só o mestre mexe
  const editaLimites = editando && souMestre;
  const porcentagem = Math.max(0, Math.min(100, (p.vida / p.vida_max) * 100));
  const vidaMaxTravada = travado("vida_max");
  const congelado = p.congelado;
  const congelou = congelado > p.limite_congelado;
  const nivel = nivelEmNumero(p.nivel);
  const somado = textoDoBonus(p.bonus_aplicado);

  return (
    <section id={id} className="grid scroll-mt-(--barra) grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2">
      {/* Vida: − e + sempre à mão, é o que mais muda durante a sessão */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-16 shrink-0 items-center justify-center rounded-full border-4 border-sangue bg-sangue/50 shadow-[0_0_24px] shadow-sangue/40 min-[360px]:size-20">
            <HeartPulse className="size-10 text-pergaminho" aria-hidden />
          </div>
          <div className="flex flex-col items-start gap-2">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="size-11"
                aria-label="Diminuir vida"
                disabled={morto || p.vida <= 0}
                onClick={() => salvarDepois({ vida: p.vida - 1 })}
              >
                <Minus />
              </Button>
              <span
                className="min-w-20 rounded-full bg-sangue px-3 py-1 text-center font-heading text-2xl tabular-nums min-[360px]:min-w-24 min-[360px]:px-4"
                aria-live="polite"
              >
                {p.vida}/{p.vida_max}
              </span>
              <Button
                variant="outline"
                className="size-11"
                aria-label="Aumentar vida"
                disabled={morto || p.vida >= p.vida_max}
                onClick={() => salvarDepois({ vida: p.vida + 1 })}
              >
                <Plus />
              </Button>
            </div>
            {/* congelamento: o círculo cinza logo abaixo da vida, como no Canva */}
            <div className="flex items-center gap-3">
              {editando ? (
                <Contador rotulo="congelamento" valor={congelado} aoMudar={(c) => salvarDepois({ congelado: c })} />
              ) : (
                <span
                  className={cn(
                    "flex h-10 items-center gap-1 rounded-full border-2 px-3 font-heading text-lg tabular-nums",
                    congelou ? "border-congelado bg-congelado/30 text-white" : "border-white/30 bg-secondary",
                  )}
                  aria-label={`Congelamento ${congelado}`}
                  title="Congelamento"
                >
                  <Snowflake className="size-4 text-congelado" aria-hidden />
                  {congelado}
                </span>
              )}
              <span className={cn("font-heading text-lg", corDoEstado[estado])}>{estado}</span>
            </div>
          </div>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-label="Vida"
          aria-valuenow={p.vida}
          aria-valuemin={0}
          aria-valuemax={p.vida_max}
        >
          <div className={cn("h-full transition-all", fundoDoEstado[estado])} style={{ width: `${porcentagem}%` }} />
        </div>
        {!morto && <DigitarVida />}
        {editando &&
          (vidaMaxTravada ? (
            <Travado />
          ) : (
            <div className="flex items-center gap-3">
              <Rotulo className="text-muted-foreground">Vida máx.</Rotulo>
              <Contador rotulo="vida máxima" valor={p.vida_max} min={1} aoMudar={(vida_max) => salvarDepois({ vida_max })} />
            </div>
          ))}
      </div>

      {/* no celular, antes dos estados, para o combate não ficar uma tela abaixo; em tela larga, no fim do bloco */}
      <div className="empty:hidden sm:order-last sm:col-span-2">{children}</div>

      {/* Estados, com o atual em destaque e o que ele impõe */}
      <div className="flex flex-col gap-2">
        <ul className="flex flex-col gap-1.5" aria-label="Estados">
          {/* o estado atual fica na cor dele; os outros em cinza legível (apagados a 35% não dava para ler no
              celular, principalmente o vermelho escuro de Morrendo) */}
          {LEGENDA.map(({ estado: e, limite }) => {
            const atual = e === estado;
            return (
              <li key={e} className="flex items-center gap-3" aria-current={atual ? "true" : undefined}>
                <Flag className={cn("size-6", bandeiraDoEstado[e], !atual && "opacity-60")} aria-hidden />
                <span className={cn("w-28 font-heading text-lg", atual ? corDoEstado[e] : "text-muted-foreground")}>
                  {e}
                </span>
                <span className={cn("text-base", atual ? "text-foreground" : "text-muted-foreground")}>{limite(p)}</span>
              </li>
            );
          })}
        </ul>
        {/* os limites de Ferido e Instável são de cada ficha; só o mestre muda */}
        {editaLimites && (
          <div className="flex flex-wrap items-center gap-3">
            <Rotulo className="text-ferido">Ferido abaixo de</Rotulo>
            <Contador
              rotulo="limiar de Ferido"
              valor={limiteDeFerido(p.vida_max, p.limiar_ferido)}
              max={p.vida_max}
              aoMudar={(limiar_ferido) => salvarDepois({ limiar_ferido })}
            />
            {p.limiar_ferido !== null && (
              <Button variant="ghost" onClick={() => salvarDepois({ limiar_ferido: null })}>
                Voltar à metade
              </Button>
            )}
          </div>
        )}
        {editaLimites && (
          <div className="flex flex-wrap items-center gap-3">
            <Rotulo className="text-instavel">Instável abaixo de</Rotulo>
            <Contador
              rotulo="limiar de Instável"
              valor={p.limiar_instavel}
              max={p.vida_max}
              aoMudar={(limiar_instavel) => salvarDepois({ limiar_instavel })}
            />
          </div>
        )}
        <p className={cn("text-base leading-snug", corDoEstado[estado])}>{EFEITO_DO_ESTADO[estado]}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:col-span-2">
        <div className="flex items-center gap-3">
          <Rotulo className="text-corrupcao">Corrupção</Rotulo>
          {editando ? (
            <Contador rotulo="corrupção" valor={p.corrupcao} aoMudar={(corrupcao) => salvarDepois({ corrupcao })} />
          ) : (
            <span className="font-heading text-3xl text-corrupcao tabular-nums">{p.corrupcao}</span>
          )}
        </div>

        {/* a regra do frio; acende quando o congelamento passa do limite */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1" role={congelou ? "status" : undefined}>
          <div
            className={cn(
              "flex flex-wrap items-center gap-x-2 gap-y-1 rounded-3xl border px-4 py-1.5 text-congelado transition-colors",
              congelou ? "border-congelado bg-congelado/20" : "border-congelado/40",
            )}
          >
            <Snowflake className={cn("size-4", congelou && "animate-pulse")} aria-hidden />
            <Rotulo>Congelado</Rotulo>
            <span className="text-sm">mais do que</span>
            {editaLimites ? (
              <Contador
                rotulo="limite de congelamento"
                valor={p.limite_congelado}
                aoMudar={(limite_congelado) => salvarDepois({ limite_congelado })}
              />
            ) : (
              <span className="font-heading text-xl">{p.limite_congelado}</span>
            )}
          </div>
          {congelou && (
            <span className="font-rotulo text-sm font-bold tracking-wider text-congelado uppercase">
              Congelou no frio!
            </span>
          )}
        </div>

        {/* Sinergia muda no meio do combate: − e + sempre à mão */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Rotulo className="flex items-center gap-1.5 text-mental">
            <Sparkles className="size-4" aria-hidden /> Sinergia
          </Rotulo>
          <Contador
            rotulo="pontos de sinergia"
            valor={p.sinergia}
            desabilitado={morto}
            aoMudar={(sinergia) => salvarDepois({ sinergia })}
          />
          {/* fora do nível por um teste de Sinergia ou um gasto: volta quando o combate acaba */}
          {nivel !== null && p.sinergia !== nivel && (
            <span className="text-base text-muted-foreground">do Nível: {nivel}</span>
          )}
        </div>

        {/* os números acima já vêm com isto; guardar o item ou perder a carta tira */}
        {somado && (
          <p className="w-full text-base leading-snug text-muted-foreground">
            Já somado, de itens e cartas: <span className="text-ouro">{somado}</span>
          </p>
        )}

        {/* a proteção (armadura) aparece no escudo do retrato; aqui só para editar */}
        {editando && (
          <div className="flex items-center gap-3">
            <Rotulo className="text-muted-foreground">Proteção</Rotulo>
            <Contador rotulo="pontos de proteção" valor={p.defesa} aoMudar={(defesa) => salvarDepois({ defesa })} />
          </div>
        )}
      </div>
    </section>
  );
}
