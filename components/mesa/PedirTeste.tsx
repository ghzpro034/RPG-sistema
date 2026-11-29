"use client";

import { ScrollText, X } from "lucide-react";
import { cn } from "cn";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ESPECIALIZACOES, NOME_CARACTERISTICA, textoDoPedido, type Grupo, type PedidoTeste } from "@/lib/ficha-tipos";
import { createClient, nomeCanal } from "@/lib/supabase/client";

const SELECT = "h-10 w-full rounded-lg border border-input bg-input/30 px-2.5 text-lg pointer-coarse:h-11";

// O teste vem como "d20:Percepção" ou "d100:vigor" no <select>
const separar = (valor: string) => {
  const [dado, ...resto] = valor.split(":");
  return { dado: dado as "d20" | "d100", alvo: resto.join(":") };
};

// Mestre: pede um teste a um ou mais personagens (D20 de uma especialização, com CD visível ou secreta, ou D100
// de uma característica) e vê os pedidos que ainda esperam o dado.
export function PedirTeste({ campanhaId, personagens }: { campanhaId: string; personagens: { id: string; nome: string }[] }) {
  const supabase = useMemo(() => createClient(), []);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [teste, setTeste] = useState("d20:Percepção");
  const [secreta, setSecreta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [abertos, setAbertos] = useState<(PedidoTeste & { cdSecreta?: number })[]>([]);
  const { dado } = separar(teste);
  // relê a lista na hora depois de pedir ou cancelar (sem esperar o tempo real)
  const reler = useRef<() => void>(() => {});

  useEffect(() => {
    let ativo = true;
    const ler = async () => {
      const { data } = await supabase
        .from("pedidos_teste")
        .select("*, pedidos_cd_secreta(cd)")
        .eq("campanha_id", campanhaId)
        .is("rolagem_id", null)
        .eq("cancelado", false)
        .order("created_at");
      if (!ativo) return;
      // o mestre também vê a CD secreta (o jogador não)
      setAbertos(
        (data ?? []).map(({ pedidos_cd_secreta, ...p }) => ({
          ...(p as PedidoTeste),
          cdSecreta: (pedidos_cd_secreta as { cd: number } | null)?.cd,
        })),
      );
    };
    reler.current = () => void ler();
    void ler();
    const canal = supabase
      .channel(nomeCanal(`pedidos-mesa-${campanhaId}`))
      .on("postgres_changes", { event: "*", schema: "public", table: "pedidos_teste", filter: `campanha_id=eq.${campanhaId}` }, () =>
        void ler(),
      )
      .subscribe();
    return () => {
      ativo = false;
      void supabase.removeChannel(canal);
    };
  }, [supabase, campanhaId]);

  const nomeDe = (id: string) => personagens.find((p) => p.id === id)?.nome ?? "?";
  const todos = personagens.length > 0 && escolhidos.length === personagens.length;

  async function pedir(form: HTMLFormElement) {
    const { dado: d, alvo } = separar(teste);
    const textoCd = String(new FormData(form).get("cd") ?? "").trim();
    const cd = d === "d20" && textoCd ? Number(textoCd) : null;
    if (!escolhidos.length) return toast.error("Escolha quem vai rolar");
    if (cd !== null && (!Number.isInteger(cd) || cd < 1 || cd > 60)) return toast.error("A CD vai de 1 a 60");
    setEnviando(true);
    const { error } = await supabase.rpc("pedir_teste", {
      p_campanha: campanhaId,
      p_personagens: escolhidos,
      p_dado: d,
      p_alvo: alvo,
      p_cd: cd,
      p_cd_secreta: Boolean(cd) && secreta,
    });
    setEnviando(false);
    if (error) return toast.error(error.message);
    toast.success(`Pedido enviado a ${escolhidos.map(nomeDe).join(", ")}`);
    setEscolhidos([]);
    reler.current();
  }

  async function cancelar(id: string) {
    const { error } = await supabase.rpc("cancelar_pedido", { p_pedido: id });
    if (error) return toast.error(error.message);
    reler.current();
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-lg tracking-wide">
        <ScrollText className="size-5 text-ouro" aria-hidden /> Pedir teste
      </h2>
      {personagens.length ? (
        <form
          className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void pedir(e.currentTarget);
          }}
        >
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quem rola">
            <button
              type="button"
              aria-pressed={todos}
              onClick={() => setEscolhidos(todos ? [] : personagens.map((p) => p.id))}
              className={cn(
                "min-h-9 rounded-full border px-3 text-base pointer-coarse:min-h-11",
                todos ? "border-ouro bg-ouro text-primary-foreground" : "border-border text-muted-foreground",
              )}
            >
              Todos
            </button>
            {personagens.map((p) => {
              const marcado = escolhidos.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={marcado}
                  onClick={() => setEscolhidos((lista) => (marcado ? lista.filter((id) => id !== p.id) : [...lista, p.id]))}
                  className={cn(
                    "min-h-9 rounded-full border px-3 text-base pointer-coarse:min-h-11",
                    marcado ? "border-ouro bg-ouro/20 text-foreground" : "border-border text-muted-foreground",
                  )}
                >
                  {p.nome}
                </button>
              );
            })}
          </div>
          <select value={teste} onChange={(e) => setTeste(e.target.value)} aria-label="Teste" className={SELECT}>
            {(Object.keys(ESPECIALIZACOES) as Grupo[]).map((grupo) => (
              <optgroup key={grupo} label={`D20 · ${NOME_CARACTERISTICA[grupo]}`}>
                {ESPECIALIZACOES[grupo].map((nome) => (
                  <option key={nome} value={`d20:${nome}`}>
                    D20 de {nome}
                  </option>
                ))}
              </optgroup>
            ))}
            <optgroup label="D100 · característica">
              {(Object.keys(NOME_CARACTERISTICA) as Grupo[]).map((grupo) => (
                <option key={grupo} value={`d100:${grupo}`}>
                  D100 de {NOME_CARACTERISTICA[grupo]}
                </option>
              ))}
            </optgroup>
          </select>
          {/* só o D20 tem CD; o D100 passa tirando até o valor da característica */}
          {dado === "d20" && (
            <div className="flex flex-wrap items-center gap-3">
              <Input name="cd" type="number" inputMode="numeric" min={1} max={60} placeholder="CD" aria-label="CD (opcional)" className="h-10 w-24 text-lg md:text-lg" />
              <label className="flex min-h-10 items-center gap-2 text-base">
                <input type="checkbox" checked={secreta} onChange={(e) => setSecreta(e.target.checked)} className="size-5 accent-[var(--ouro)]" />
                CD secreta
              </label>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            {dado === "d20" ? "Com CD, o app diz se passou (empate passa). Sem CD, você julga no feed." : "Passa tirando até o valor da característica."}
          </p>
          <Button type="submit" size="lg" disabled={enviando || !escolhidos.length} className="font-heading">
            {enviando ? "Pedindo…" : "Pedir"}
          </Button>
        </form>
      ) : (
        <p className="text-base text-muted-foreground">Nenhum personagem na mesa ainda.</p>
      )}

      {abertos.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Pedidos esperando o dado">
          {abertos.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-lg border border-ouro/30 px-3 py-1.5 text-base">
              <span className="min-w-0 flex-1">
                <b>{nomeDe(p.personagem_id)}</b> · {textoDoPedido(p)}
                {p.cd_secreta && p.cdSecreta ? <span className="text-muted-foreground"> ({p.cdSecreta})</span> : null}
                <span className="block text-sm text-muted-foreground">esperando o dado</span>
              </span>
              <Button variant="ghost" size="icon-sm" aria-label={`Cancelar o pedido para ${nomeDe(p.personagem_id)}`} onClick={() => void cancelar(p.id)}>
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
