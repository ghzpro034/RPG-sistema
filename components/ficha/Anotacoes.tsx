"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Loader2, NotebookPen, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";
import { toast } from "sonner";
import { Vazio } from "@/components/Estados";
import { useFicha } from "@/components/ficha/contexto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Anotacao } from "@/lib/ficha-tipos";
import { createClient } from "@/lib/supabase/client";

type Escrita = Pick<Anotacao, "titulo" | "texto">;

// O que foi digitado e ainda não chegou ao banco. Fica fora do componente porque a aba desmonta ao trocar:
// se o envio falhar, o texto volta quando a aba abrir de novo.
const pendentes = new Map<string, Escrita>();
// um envio de cada vez: dois ao mesmo tempo poderiam chegar trocados
const fila = { atual: Promise.resolve() };

const COLUNAS = "id, titulo, texto, atualizada_em";
const dataDaNota = (quando: string) =>
  new Date(quando).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

// As notas do jogador: só o dono da ficha escreve e o mestre só lê. Quem garante isso é o banco (RLS); a tela
// apenas esconde os campos. Salva sozinha, uma pausa depois da última letra.
export function Anotacoes() {
  const { personagem, souMestre, morto, setStatus } = useFicha();
  const podeEscrever = !souMestre && !morto;
  const supabase = useMemo(() => createClient(), []);
  const [notas, setNotas] = useState<Anotacao[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [abertas, setAbertas] = useState<string[]>([]);
  const [criando, setCriando] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase
      .from("anotacoes")
      .select(COLUNAS)
      .eq("personagem_id", personagem.id)
      .order("atualizada_em", { ascending: false });
    if (error) return setFalhou(true);
    setFalhou(false);
    setNotas((data as Anotacao[]).map((n) => ({ ...n, ...pendentes.get(n.id) })));
  }, [supabase, personagem.id]);

  const enviar = useCallback(() => {
    clearTimeout(timer.current);
    fila.atual = fila.atual.then(async () => {
      for (const [id, escrita] of [...pendentes]) {
        setStatus("salvando");
        const { data, error } = await supabase
          .from("anotacoes")
          .update(escrita)
          .eq("id", id)
          .select("atualizada_em")
          .maybeSingle();
        if (error || !data) {
          // o texto continua na tela e na lista de pendentes: tenta de novo na próxima letra, em 10 s ou quando a internet voltar
          setStatus("erro");
          toast.error("A anotação ainda não foi salva. Não feche a ficha.", { id: "anotacao-nao-salva" });
          return;
        }
        // se a pessoa digitou durante o envio, o texto novo segue pendente
        if (pendentes.get(id) === escrita) pendentes.delete(id);
        setStatus("salvo");
        toast.dismiss("anotacao-nao-salva");
        setNotas((atuais) =>
          atuais?.map((n) => (n.id === id ? { ...n, atualizada_em: data.atualizada_em as string } : n)) ?? null,
        );
      }
    });
    return fila.atual;
  }, [supabase, setStatus]);

  // não perde o que foi digitado ao trocar de aba, bloquear o celular ou sair; e busca de novo ao voltar
  useEffect(() => {
    void enviar().then(carregar);
    const aoTrocar = () => {
      if (document.visibilityState === "hidden") void enviar();
      else void enviar().then(carregar);
    };
    const aoSair = () => void enviar();
    // salvamento que falhou: tenta de novo sozinho
    const insistir = setInterval(() => {
      if (pendentes.size) void enviar();
    }, 10_000);
    document.addEventListener("visibilitychange", aoTrocar);
    window.addEventListener("pagehide", aoSair);
    window.addEventListener("online", aoSair);
    return () => {
      clearInterval(insistir);
      document.removeEventListener("visibilitychange", aoTrocar);
      window.removeEventListener("pagehide", aoSair);
      window.removeEventListener("online", aoSair);
      void enviar();
    };
  }, [carregar, enviar]);

  function escrever(nota: Anotacao, parte: Partial<Escrita>) {
    const escrita = { titulo: nota.titulo, texto: nota.texto, ...parte };
    pendentes.set(nota.id, escrita);
    setNotas((atuais) => atuais?.map((n) => (n.id === nota.id ? { ...n, ...escrita } : n)) ?? null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void enviar(), 800);
  }

  async function criar() {
    setCriando(true);
    const { data, error } = await supabase
      .from("anotacoes")
      .insert({ personagem_id: personagem.id })
      .select(COLUNAS)
      .single();
    setCriando(false);
    if (error) return toast.error(error.message);
    const nova = data as Anotacao;
    setNotas((atuais) => [nova, ...(atuais ?? [])]);
    setAbertas((a) => [...a, nova.id]);
  }

  async function apagar(id: string) {
    pendentes.delete(id);
    const { data, error } = await supabase.from("anotacoes").delete().eq("id", id).select("id");
    if (error || !data?.length) {
      toast.error(error?.message ?? "Não foi possível apagar a anotação");
      return;
    }
    setNotas((atuais) => atuais?.filter((n) => n.id !== id) ?? null);
    toast.success("Anotação apagada");
  }

  const alternar = (id: string) => setAbertas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-48 text-lg leading-snug text-muted-foreground">
          {souMestre
            ? "O que o jogador anotou. Só ele escreve aqui."
            : morto
              ? "Ficha no memorial: as anotações ficam só para leitura."
              : "Pistas, nomes e combinados. O mestre também lê o que você escreve aqui."}
        </p>
        {podeEscrever && (
          <Button size="lg" className="h-11" disabled={criando || !notas} onClick={criar}>
            {criando ? <Loader2 className="animate-spin" /> : <Plus />} Nova nota
          </Button>
        )}
      </div>

      {falhou && !notas ? (
        <div className="flex flex-wrap items-center gap-3" role="alert">
          <p className="text-lg">Não foi possível carregar as anotações.</p>
          <Button variant="outline" size="lg" className="h-11" onClick={() => void carregar()}>
            Tentar de novo
          </Button>
        </div>
      ) : !notas ? (
        <p className="flex items-center gap-2 text-lg text-muted-foreground" role="status">
          <Loader2 className="size-5 animate-spin" aria-hidden /> Carregando as anotações…
        </p>
      ) : !notas.length ? (
        <Vazio icone={NotebookPen} titulo="Nenhuma anotação" compacto>
          {souMestre ? "O jogador ainda não escreveu nada." : podeEscrever ? "Toque em “Nova nota” para começar." : null}
        </Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {notas.map((nota) => (
            <Nota
              key={nota.id}
              nota={nota}
              aberta={abertas.includes(nota.id)}
              aoAlternar={() => alternar(nota.id)}
              aoEscrever={podeEscrever ? (parte) => escrever(nota, parte) : undefined}
              aoApagar={podeEscrever ? () => apagar(nota.id) : undefined}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Nota({
  nota,
  aberta,
  aoAlternar,
  aoEscrever,
  aoApagar,
}: {
  nota: Anotacao;
  aberta: boolean;
  aoAlternar: () => void;
  /** sem ela, a nota é só leitura (mestre ou memorial) */
  aoEscrever?: (parte: Partial<Escrita>) => void;
  aoApagar?: () => Promise<void>;
}) {
  const titulo = nota.titulo.trim() || "Sem título";
  const corpo = `nota-${nota.id}`;
  return (
    <li className="moldura-carta flex flex-col gap-3 rounded-xl bg-card p-3 text-white/40">
      <h4 className="font-sans font-normal text-foreground">
        <button
          type="button"
          aria-expanded={aberta}
          aria-controls={corpo}
          onClick={aoAlternar}
          className="flex min-h-11 w-full items-center gap-3 rounded-md text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-heading text-xl leading-tight break-words">{titulo}</span>
            {!aberta && nota.texto.trim() && (
              <span className="line-clamp-2 text-base leading-snug break-words text-muted-foreground">{nota.texto}</span>
            )}
            <span className="block text-sm text-muted-foreground">{dataDaNota(nota.atualizada_em)}</span>
          </span>
          <ChevronDown
            className={cn("size-5 shrink-0 text-muted-foreground transition-transform", aberta && "rotate-180")}
            aria-hidden
          />
        </button>
      </h4>
      {aberta && (
        <div id={corpo} className="flex flex-col gap-3 text-foreground">
          {aoEscrever ? (
            <>
              <Input
                aria-label="Título da nota"
                placeholder="Título"
                maxLength={120}
                value={nota.titulo}
                onChange={(e) => aoEscrever({ titulo: e.target.value })}
                className="h-11 text-lg md:text-lg"
              />
              <Textarea
                aria-label={`Texto da nota ${titulo}`}
                placeholder="Escreva aqui…"
                maxLength={20000}
                value={nota.texto}
                onChange={(e) => aoEscrever({ texto: e.target.value })}
                className="min-h-40 text-lg leading-snug md:text-lg"
              />
              {aoApagar && <BotaoApagar aoApagar={aoApagar} />}
            </>
          ) : (
            <p className="text-lg leading-snug break-words whitespace-pre-wrap">
              {nota.texto.trim() || <span className="text-muted-foreground">Nota sem texto.</span>}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

// dois toques, como no Usar das cartas: a nota apagada não volta
function BotaoApagar({ aoApagar }: { aoApagar: () => Promise<void> }) {
  const [confirmando, setConfirmando] = useState(false);
  const [apagando, setApagando] = useState(false);

  useEffect(() => {
    if (!confirmando) return;
    const espera = setTimeout(() => setConfirmando(false), 5000);
    return () => clearTimeout(espera);
  }, [confirmando]);

  if (!confirmando) {
    return (
      <Button variant="ghost" size="lg" className="h-11 self-start" onClick={() => setConfirmando(true)}>
        <Trash2 /> Apagar nota
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="destructive"
        size="lg"
        className="h-11"
        disabled={apagando}
        onClick={async () => {
          setApagando(true);
          await aoApagar();
          setApagando(false);
          setConfirmando(false);
        }}
      >
        <Trash2 /> Confirmar: apagar
      </Button>
      <Button variant="ghost" size="lg" className="h-11" disabled={apagando} onClick={() => setConfirmando(false)}>
        Cancelar
      </Button>
    </div>
  );
}
