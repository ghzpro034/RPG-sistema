"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Backpack,
  Brain,
  Check,
  Dices,
  Gem,
  HeartPulse,
  Layers,
  Loader2,
  NotebookPen,
  Pencil,
  ScrollText,
  Skull,
  Sparkles,
  Swords,
  TriangleAlert,
} from "lucide-react";
import { cn } from "cn";
import { Anotacoes } from "@/components/ficha/Anotacoes";
import { Atributos } from "@/components/ficha/Atributos";
import { ALVO_COMBATE, ALVO_PEDIDOS, AvisosProvider, useAvisos } from "@/components/ficha/avisos";
import { Divisor } from "@/components/Divisor";
import { Baralho } from "@/components/ficha/Baralho";
import { Combate } from "@/components/ficha/Combate";
import { Pedidos } from "@/components/ficha/Pedidos";
import { Cabecalho } from "@/components/ficha/Cabecalho";
import { Conhecimento } from "@/components/ficha/Conhecimento";
import { useConteudoAoVivo } from "@/components/ficha/conteudo";
import { FichaProvider, useFicha, type StatusSalvamento } from "@/components/ficha/contexto";
import { EnganarMorte } from "@/components/ficha/EnganarMorte";
import { Inventario } from "@/components/ficha/Inventario";
import { MemoriasGracas } from "@/components/ficha/MemoriasGracas";
import { PainelResultado, RoladorProvider } from "@/components/ficha/rolador";
import { TelaAcesa } from "@/components/ficha/TelaAcesa";
import { Travas } from "@/components/ficha/Travas";
import { Vitais } from "@/components/ficha/Vitais";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { corDoEstado, estadoDe } from "@/lib/estado";
import type { DadosFicha } from "@/lib/ficha-tipos";

const TEXTO_STATUS: Record<StatusSalvamento, string> = {
  ocioso: "",
  salvando: "Salvando…",
  salvo: "Salvo",
  erro: "Não salvou",
};

// os três pontos da ficha que o jogador mais procura durante a sessão (as seções têm scroll-mt-(--barra) para
// não ficarem debaixo da barra)
const ALVO_VIDA = "ficha-vida";
const ALVO_DADO = "ficha-dado";
const ALVO_CARTAS = "ficha-cartas";

function irPara(id: string) {
  const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
}

function Atalho({
  alvo,
  rotulo,
  className,
  children,
}: {
  alvo: string;
  rotulo: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      onClick={() => irPara(alvo)}
      className={cn(
        "flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-secondary/40 px-1.5 text-base min-[360px]:px-2.5 transition-colors hover:bg-secondary active:bg-accent",
        className,
      )}
    >
      {children}
    </button>
  );
}

// Segunda linha da barra: o que pede ação agora, mesmo com a ficha rolada lá embaixo.
function AvisosDaBarra() {
  const { minhaVez, pedidos } = useAvisos();
  if (!minhaVez && !pedidos.length) return null;
  const botao =
    "flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-ouro bg-ouro/15 px-2 font-heading text-lg text-ouro active:bg-ouro/30";
  return (
    <div className="flex gap-1.5 pb-1 motion-safe:animate-entrar">
      {minhaVez && (
        <button type="button" onClick={() => irPara(ALVO_COMBATE)} className={botao}>
          <Swords className="size-4 shrink-0" aria-hidden /> É a sua vez!
        </button>
      )}
      {pedidos.length > 0 && (
        <button type="button" onClick={() => irPara(ALVO_PEDIDOS)} className={botao}>
          <ScrollText className="size-4 shrink-0" aria-hidden />
          {pedidos.length === 1 ? "Teste pedido" : `${pedidos.length} testes`}
        </button>
      )}
    </div>
  );
}

// Presa no topo: no celular a vida e o dado ficam a mais de duas telas de rolagem, então a barra mostra a vida e
// o PE o tempo todo e leva a cada parte com um toque. Editando, ela guarda o "Concluir".
function BarraFixa() {
  const { personagem, editando, setEditando, status, morto } = useFicha();
  const { combate } = useAvisos();
  if (morto) {
    return (
      <div className="flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-card px-4 py-4 text-center">
        <Skull className="size-7 text-muted-foreground" aria-hidden />
        <p className="font-rotulo text-lg tracking-[0.2em] uppercase">No memorial</p>
        <p className="text-base text-muted-foreground" suppressHydrationWarning>
          Morreu em {new Date(personagem.morto_em!).toLocaleDateString("pt-BR")}. A ficha é só leitura.
        </p>
        {personagem.epitafio && <p className="mt-1 max-w-prose text-lg italic">“{personagem.epitafio}”</p>}
      </div>
    );
  }
  const estado = estadoDe(personagem.vida, personagem.vida_max, personagem.limiar_instavel, personagem.limiar_ferido);
  return (
    <div className="sticky top-0 z-10 -mx-4 border-b border-border/60 bg-background/90 px-4 backdrop-blur">
      <div className="flex items-center gap-1 py-1 min-[360px]:gap-2 sm:py-2">
        {editando ? (
          <p className="min-w-0 flex-1 text-base text-muted-foreground">Editando a ficha</p>
        ) : (
          <nav aria-label="Atalhos da ficha" className="flex min-w-0 flex-1 items-center gap-1 min-[360px]:gap-1.5">
            <Atalho alvo={ALVO_VIDA} rotulo={`Ir para a vida: ${personagem.vida} de ${personagem.vida_max}, ${estado}`}>
              <HeartPulse className={cn("size-4", corDoEstado[estado])} aria-hidden />
              <span className="font-heading text-lg tabular-nums">
                {personagem.vida}/{personagem.vida_max}
              </span>
            </Atalho>
            <Atalho alvo={ALVO_DADO} rotulo={`Ir para o dado: ${personagem.pe} de ${personagem.pe_max} PE`}>
              <Dices className="hidden size-4 text-ouro min-[360px]:block" aria-hidden />
              <span className="hidden min-[400px]:inline">Dado</span>
              <span className="font-heading text-lg text-ouro tabular-nums">
                <span className="font-sans text-sm">PE</span> {personagem.pe}
              </span>
            </Atalho>
            {/* durante a luta, mesmo fora da vez: Defender é reação */}
            {combate?.em_combate && (
              <Atalho alvo={ALVO_COMBATE} rotulo="Ir para o combate">
                <Swords className="size-4 text-instavel" aria-hidden />
              </Atalho>
            )}
            <Atalho alvo={ALVO_CARTAS} rotulo="Ir para as cartas e o inventário">
              <Layers className="size-4" aria-hidden />
              <span className="hidden min-[400px]:inline">Cartas</span>
            </Atalho>
          </nav>
        )}
        {/* no celular só o ícone, para a barra caber; o texto fica para leitores de tela */}
        <span className="flex shrink-0 items-center gap-1.5 text-base text-muted-foreground" aria-live="polite">
          {status === "salvando" && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {status === "salvo" && <Check className="size-4 text-estavel sm:hidden" aria-hidden />}
          {status === "erro" && <TriangleAlert className="size-4 text-instavel" aria-hidden />}
          <span className={cn(status === "erro" ? "text-instavel" : "sr-only sm:not-sr-only")}>{TEXTO_STATUS[status]}</span>
        </span>
        <Button
          variant={editando ? "default" : "outline"}
          size="lg"
          className="h-11 min-w-11 shrink-0 font-heading"
          aria-label={editando ? "Concluir a edição" : "Editar ficha"}
          onClick={() => setEditando(!editando)}
        >
          {editando ? <Check /> : <Pencil />}
          {editando ? "Concluir" : <span className="hidden sm:inline">Editar ficha</span>}
        </Button>
      </div>
      <AvisosDaBarra />
    </div>
  );
}

// arquétipo e trauma no Baralho; habilidade única e habilidades de Caminho na aba própria, como no Canva
const TIPOS_BARALHO = ["arquetipo", "trauma"] as const;
const TIPOS_HABILIDADE = ["habilidade", "caminho"] as const;

// A aba aberta fica guardada no aparelho: ao recarregar, o jogador volta para onde estava.
const ABAS = [
  { valor: "baralho", nome: "Baralho", Icone: Layers },
  { valor: "inventario", nome: "Inventário", Icone: Backpack },
  { valor: "conhecimento", nome: "Conhecimento", Icone: Brain },
  { valor: "habilidade", nome: "Habilidade e Caminho", Icone: Sparkles },
  { valor: "memorias", nome: "Memórias e Graças", Icone: Gem },
  { valor: "anotacoes", nome: "Anotações", Icone: NotebookPen },
];
const semAssinatura = () => () => {};

function useAbaGuardada(chave: string) {
  // no servidor não há o que ler: a primeira pintura é o Baralho
  const guardada = useSyncExternalStore(
    semAssinatura,
    () => {
      try {
        return localStorage.getItem(chave);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const aba = escolhida ?? (guardada && ABAS.some((a) => a.valor === guardada) ? guardada : "baralho");

  function trocar(nova: string) {
    setEscolhida(nova);
    try {
      localStorage.setItem(chave, nova);
    } catch {
      // sem armazenamento a aba só não é lembrada
    }
  }
  return [aba, trocar] as const;
}

function Conteudo({ dados }: { dados: DadosFicha }) {
  const { personagem, souMestre: mestre, morto } = useFicha();
  // no memorial o mestre só lê: some o dar carta, memórias e graças
  const souMestre = mestre && !morto;
  const ao = useConteudoAoVivo(personagem.id, dados);
  const [aba, trocarAba] = useAbaGuardada(`asm_aba_${personagem.id}`);
  const [itensAbertos, setItensAbertos] = useState<string[]>([]);
  const alternarItem = (id: string) =>
    setItensAbertos((abertos) => (abertos.includes(id) ? abertos.filter((a) => a !== id) : [...abertos, id]));
  // remonta o inventário quando o banco muda (item entregue pelo mestre, por exemplo)
  const chaveInventario = ao.inventario.map((i) => `${i.id}:${i.quantidade}:${i.memorias_desbloqueadas}:${i.equipado}`).join("|");

  return (
    <>
      {/* o teste que o mestre pediu aparece antes de tudo */}
      <Pedidos />
      <Cabecalho retratoInicial={dados.retratoUrl} cartas={ao.cartas} />
      <Divisor />
      {/* a vida vem antes do combate: é o que o jogador mais olha e mexe no meio da luta */}
      <Vitais id={ALVO_VIDA}>
        {/* só aparece durante o combate da mesa aberta */}
        <Combate atributos={dados.atributos} inventario={ao.inventario} cartas={ao.cartas} />
      </Vitais>
      <Divisor />
      <Atributos id={ALVO_DADO} inicial={dados.atributos} />
      <Divisor />

      <Tabs id={ALVO_CARTAS} value={aba} onValueChange={(v) => trocarAba(String(v))} className="scroll-mt-(--barra) gap-4">
        {/* todas as abas à vista, sem rolar para o lado: 2 colunas no celular, 3 no tablet, uma linha no PC */}
        <TabsList className="grid! h-auto! w-full grid-cols-2 gap-1 sm:grid-cols-3 lg:flex! lg:flex-nowrap">
          {ABAS.map(({ valor, nome, Icone }) => (
            <TabsTrigger key={valor} value={valor} className="h-11 px-1 text-sm min-[390px]:text-base sm:px-2 lg:flex-1">
              <Icone className="hidden min-[360px]:block" aria-hidden /> {nome}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="baralho">
          <Baralho
            personagemId={personagem.id}
            cartas={ao.cartas}
            tipos={[...TIPOS_BARALHO]}
            vazio="O mestre ainda não te deu nenhuma carta."
            souMestre={souMestre}
            catalogo={dados.catalogoCartas}
            campanhaAtual={dados.campanhaAtual}
            aoMudar={ao.recarregarCartas}
          />
        </TabsContent>
        <TabsContent value="inventario">
          <Inventario
            key={chaveInventario}
            inicial={ao.inventario}
            aoMudar={ao.recarregarInventario}
            abertos={itensAbertos}
            aoAlternar={alternarItem}
          />
        </TabsContent>
        <TabsContent value="habilidade" className="flex flex-col gap-5">
          <Baralho
            personagemId={personagem.id}
            cartas={ao.cartas}
            tipos={[...TIPOS_HABILIDADE]}
            vazio="Nenhuma habilidade única ou de Caminho ainda."
            souMestre={souMestre}
            catalogo={dados.catalogoCartas}
            campanhaAtual={dados.campanhaAtual}
            aoMudar={ao.recarregarCartas}
          />
          <EnganarMorte cartas={ao.cartas} />
        </TabsContent>
        <TabsContent value="conhecimento">
          <Conhecimento />
        </TabsContent>
        <TabsContent value="memorias">
          <MemoriasGracas
            personagemId={personagem.id}
            inventario={ao.inventario}
            gracas={ao.gracas}
            souMestre={souMestre}
            aoMudarInventario={ao.recarregarInventario}
            aoMudarGracas={ao.recarregarGracas}
          />
        </TabsContent>
        <TabsContent value="anotacoes">
          <Anotacoes />
        </TabsContent>
      </Tabs>
      {/* liga-se uma vez só: fica no fim, sem empurrar a ficha para baixo */}
      {!morto && <TelaAcesa />}
    </>
  );
}

// --barra: a altura que a barra presa ocupa (maior quando tem aviso), para os atalhos não esconderem o título
function Corpo({ dados, children }: { dados: DadosFicha; children?: React.ReactNode }) {
  const { minhaVez, pedidos } = useAvisos();
  return (
    // pb-28: espaço para o painel do resultado, que fica preso embaixo
    <div
      className={cn(
        "flex flex-col gap-8 pb-28",
        minhaVez || pedidos.length ? "[--barra:7rem]" : "[--barra:4rem]",
      )}
    >
      <BarraFixa />
      {dados.souMestre && !dados.personagem.morto_em && <Travas />}
      <Conteudo dados={dados} />
      {children}
    </div>
  );
}

/** children: o que vem depois da ficha (os companheiros de mesa) */
export function Ficha({ dados, children }: { dados: DadosFicha; children?: React.ReactNode }) {
  return (
    <FichaProvider inicial={dados.personagem} souMestre={dados.souMestre}>
      <RoladorProvider campanhaAtual={dados.campanhaAtual}>
        <AvisosProvider campanhaAtual={dados.campanhaAtual}>
          <Corpo dados={dados}>{children}</Corpo>
        </AvisosProvider>
        <PainelResultado />
      </RoladorProvider>
    </FichaProvider>
  );
}
