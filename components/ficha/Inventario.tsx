"use client";

import { ChevronDown, Star, Trash2 } from "lucide-react";
import { cn } from "cn";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Contador } from "@/components/ficha/campos";
import { useFicha } from "@/components/ficha/contexto";
import { BotoesDeDano } from "@/components/ficha/Dano";
import { Button } from "@/components/ui/button";
import {
  ESPACOS_DE_EQUIPAR,
  RARIDADES,
  textoDoBonus,
  type ItemInventario,
  type Raridade,
} from "@/lib/ficha-tipos";
import { createClient } from "@/lib/supabase/client";

// o lucide não tem dente; este é o ícone da moeda
function Dente({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" className={className} aria-hidden>
      <path d="M7 3c-2.5 0-4 2-4 4.5 0 2 .8 3.4 1.4 5 .6 1.7.8 3.6 1.2 5.6.4 2 1 2.9 1.9 2.9 1.2 0 1.5-1.6 1.9-3.6.3-1.6.8-3 2.6-3s2.3 1.4 2.6 3c.4 2 .7 3.6 1.9 3.6.9 0 1.5-.9 1.9-2.9.4-2 .6-3.9 1.2-5.6.6-1.6 1.4-3 1.4-5C21 5 19.5 3 17 3c-2 0-3 1.2-5 1.2S9 3 7 3Z" />
    </svg>
  );
}

// As estrelas ★ da ficha do Canva: o nível de memória da arma (acesas = memórias desbloqueadas).
export function Estrelas({ total, acesas, className }: { total: number; acesas: number; className?: string }) {
  if (total <= 0) return null;
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${acesas} de ${total} memórias desbloqueadas`}>
      {Array.from({ length: total }, (_, n) => (
        <Star key={n} className={cn("size-4", n < acesas ? "fill-ouro text-ouro" : "text-white/30")} aria-hidden />
      ))}
    </span>
  );
}

export function Inventario({
  inicial,
  aoMudar,
  abertos,
  aoAlternar,
}: {
  inicial: ItemInventario[];
  aoMudar: () => Promise<void>;
  /** os itens abertos ficam com quem usa o inventário: ele é remontado quando o banco muda */
  abertos: string[];
  aoAlternar: (id: string) => void;
}) {
  const { personagem, editando, setStatus, salvarDepois, morto, souMestre, sincronizar } = useFicha();
  const dentes = personagem.dentes ?? 0;
  const supabase = useMemo(() => createClient(), []);
  const [itens, setItens] = useState(inicial);
  const confirmados = useRef(inicial);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [confirmando, setConfirmando] = useState<string | null>(null);
  // o total de espaços é da ficha; só o mestre muda
  const editaEspacos = editando && souMestre;

  useEffect(() => {
    const pendentes = timers.current;
    return () => pendentes.forEach(clearTimeout);
  }, []);

  function voltarAtras(mensagem: string) {
    toast.error(mensagem);
    setItens(confirmados.current);
    setStatus("erro");
  }

  // espera os cliques seguidos em − e + antes de salvar
  function mudarQuantidade(id: string, quantidade: number) {
    setItens((lista) => lista.map((i) => (i.id === id ? { ...i, quantidade } : i)));
    clearTimeout(timers.current.get(id));
    timers.current.set(
      id,
      setTimeout(async () => {
        setStatus("salvando");
        const { error } = await supabase.from("inventario").update({ quantidade }).eq("id", id);
        if (error) return voltarAtras(error.message);
        confirmados.current = confirmados.current.map((i) => (i.id === id ? { ...i, quantidade } : i));
        setStatus("salvo");
      }, 500),
    );
  }

  async function remover(id: string) {
    setConfirmando(null);
    setItens((lista) => lista.filter((i) => i.id !== id));
    setStatus("salvando");
    const { error } = await supabase.from("inventario").delete().eq("id", id);
    if (error) return voltarAtras(error.message);
    confirmados.current = confirmados.current.filter((i) => i.id !== id);
    setStatus("salvo");
    toast.success("Item removido");
    // o que o item somava sai da ficha
    await sincronizar();
  }

  // o banco guarda um item por espaço e soma (ou tira) os efeitos na ficha
  async function equipar(id: string, equipado: boolean) {
    setStatus("salvando");
    const { error } = await supabase.from("inventario").update({ equipado }).eq("id", id);
    if (error) return voltarAtras(error.message);
    setStatus("salvo");
    await Promise.all([aoMudar(), sincronizar()]);
  }

  const total = personagem.espacos;
  const vazios = Math.max(0, total - itens.length);
  // um inventário só; dentro dele os itens ficam do Comum ao Único
  const ordem = (r: Raridade) => RARIDADES.findIndex((x) => x.valor === r);
  const emOrdem = [...itens].sort((a, b) => ordem(a.item.raridade) - ordem(b.item.raridade));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-base text-muted-foreground">
          {itens.length} de {total} espaços ocupados. Itens novos vêm do mestre.
        </p>
        {/* dentes: a moeda do RPG */}
        <div className="flex items-center gap-2 rounded-full border border-white/40 py-1 pr-1 pl-4">
          {editando ? (
            <Contador rotulo="dentes" valor={dentes} aoMudar={(d) => salvarDepois({ dentes: d })} />
          ) : (
            <span className="font-heading text-2xl tabular-nums">{dentes}</span>
          )}
          <span className="flex size-10 items-center justify-center rounded-full border-2 border-white/70 bg-black">
            <Dente className="size-6" />
          </span>
          <span className="pr-3 font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase">Dentes</span>
        </div>
      </div>

      {/* os três espaços "Equipado": só o que está aqui soma na ficha */}
      <section className="flex flex-col gap-2" aria-label="Equipado">
        <h3 className="font-rotulo text-sm tracking-[0.25em] text-ouro uppercase">Equipado</h3>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-3">
          {ESPACOS_DE_EQUIPAR.map((espaco) => {
            const linha = itens.find((i) => i.equipado && i.item.equipa === espaco.valor);
            return (
              <li
                key={espaco.valor}
                className={cn(
                  "flex items-baseline gap-3 rounded-xl px-3 py-2 sm:block sm:p-3",
                  linha ? "border border-ouro/60 bg-card" : "border-2 border-dashed border-white/20",
                )}
              >
                <p className="w-24 shrink-0 font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase sm:w-auto">
                  {espaco.nome}
                </p>
                <div className="min-w-0">
                  <p className={cn("text-lg leading-tight break-words", !linha && "text-muted-foreground")}>
                    {linha?.item.nome ?? "Vazio"}
                  </p>
                  {linha && textoDoBonus(linha.item.bonus_ficha) && (
                    <p className="text-base leading-snug text-ouro">{textoDoBonus(linha.item.bonus_ficha)}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {editaEspacos && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-rotulo text-xs tracking-[0.25em] text-muted-foreground uppercase">Espaços</span>
          <Contador rotulo="espaços do inventário" valor={total} max={60} aoMudar={(espacos) => salvarDepois({ espacos })} />
        </div>
      )}

      {/* os itens e, depois, os espaços livres tracejados: qualquer raridade ocupa qualquer espaço */}
      <ul className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 sm:grid-cols-2" aria-label="Itens">
        {emOrdem.map(({ id, quantidade, memorias_desbloqueadas, equipado, item }) => {
          const raridade = RARIDADES[ordem(item.raridade)];
          const aberto = abertos.includes(id);
          return (
            <li
              key={id}
              className={cn(
                "moldura-carta flex flex-col gap-3 rounded-xl bg-card p-3 text-white/40",
                quantidade === 0 && "opacity-60",
              )}
            >
              {/* fechado: só o nome, o dano e a quantidade; o resto abre ao toque (cinco itens ocupavam 4 telas) */}
              <h4 className="font-sans font-normal text-foreground">
                <button
                  type="button"
                  aria-expanded={aberto}
                  onClick={() => aoAlternar(id)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-md text-left"
                >
                  <span className={cn("size-14 shrink-0 overflow-hidden rounded-md border-2 bg-secondary", raridade.borda)}>
                    {item.imagemUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Supabase
                      <img src={item.imagemUrl} alt="" className="size-full object-cover" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block font-heading text-xl leading-tight break-words", raridade.cor)}>
                      {item.nome}
                    </span>
                    <span className="flex flex-wrap items-baseline gap-x-3 text-base">
                      {/* o dano em destaque, como "D10 de DANO" na ficha */}
                      {item.dano && (
                        <span className="font-bold text-instavel tabular-nums">
                          {item.dano} <span className="font-rotulo text-xs tracking-[0.2em] uppercase">de dano</span>
                        </span>
                      )}
                      <span className="tabular-nums">×{quantidade}</span>
                      <span className={cn("font-rotulo text-xs tracking-[0.2em] uppercase", raridade.cor)}>
                        {raridade.nome}
                      </span>
                      {equipado && (
                        <span className="font-rotulo text-xs tracking-[0.2em] text-ouro uppercase">Equipado</span>
                      )}
                    </span>
                  </span>
                  <ChevronDown
                    className={cn("size-5 shrink-0 text-muted-foreground transition-transform", aberto && "rotate-180")}
                    aria-hidden
                  />
                </button>
              </h4>
              {aberto && (
                <>
                  {item.efeito && <p className="font-heading text-base text-ouro">{item.efeito}</p>}
                  <Estrelas total={item.max_memorias} acesas={memorias_desbloqueadas} />
                  {item.descricao && <p className="text-base leading-snug text-muted-foreground">{item.descricao}</p>}
                  {item.equipa && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-foreground">
                      <p className="min-w-0 text-base leading-snug text-muted-foreground">
                        {ESPACOS_DE_EQUIPAR.find((e) => e.valor === item.equipa)?.nome}
                        {textoDoBonus(item.bonus_ficha) && <span className="text-ouro"> · {textoDoBonus(item.bonus_ficha)}</span>}
                      </p>
                      {!morto && (
                        <Button
                          variant={equipado ? "outline" : "default"}
                          size="lg"
                          className="h-11 font-heading"
                          disabled={quantidade === 0}
                          onClick={() => equipar(id, !equipado)}
                        >
                          {equipado ? "Desequipar" : "Equipar"}
                        </Button>
                      )}
                    </div>
                  )}
                  {item.dano && !morto && !editando && <BotoesDeDano inventarioId={id} dano={item.dano} />}
                  {item.criador && (
                    <p className="font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase">
                      Criado por <span className="text-foreground">{item.criador}</span>
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2 text-foreground">
                    <Contador
                      rotulo={`quantidade de ${item.nome}`}
                      valor={quantidade}
                      desabilitado={morto}
                      aoMudar={(q) => mudarQuantidade(id, q)}
                    />
                    {/* o mestre remove direto; o player só no modo edição */}
                    {(editando || (souMestre && !morto)) &&
                      (confirmando === id ? (
                        <Button variant="destructive" size="lg" className="h-11" onClick={() => remover(id)} onBlur={() => setConfirmando(null)}>
                          Remover mesmo
                        </Button>
                      ) : (
                        <Button variant="ghost" size="lg" className="h-11" onClick={() => setConfirmando(id)} aria-label={`Remover ${item.nome}`}>
                          <Trash2 /> Remover
                        </Button>
                      ))}
                  </div>
                </>
              )}
            </li>
          );
        })}
        {Array.from({ length: vazios }, (_, n) => (
          <li
            key={`vazio-${n}`}
            className="flex min-h-11 items-center justify-center rounded-xl border-2 border-dashed border-white/20 text-base text-muted-foreground"
          >
            Espaço vazio
          </li>
        ))}
      </ul>
    </div>
  );
}

export type { Raridade };
