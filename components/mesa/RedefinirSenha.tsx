"use client";

import { Copy, LockKeyhole } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { redefinirSenhaDoJogador } from "@/app/actions";
import { Campo } from "@/components/Campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { Jogador } from "@/lib/mesa";

type Entregue = { jogador: string; usuario: string | null; senha: string };

// O login não tem e-mail, então não existe "esqueci a senha": quem cria uma senha nova para o jogador é o mestre.
export function RedefinirSenha({ jogadores }: { jogadores: Jogador[] }) {
  const [aberto, setAberto] = useState(false);
  const [jogadorId, setJogadorId] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [entregue, setEntregue] = useState<Entregue | null>(null);
  const [enviando, iniciar] = useTransition();

  if (!jogadores.length && !aberto) return null;

  // ao fechar, a senha não fica guardada
  function fechar() {
    setAberto(false);
    setJogadorId("");
    setSenha("");
    setErro(null);
    setEntregue(null);
  }

  function redefinir(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    iniciar(async () => {
      const resultado = await redefinirSenhaDoJogador({ jogadorId, senha });
      if ("erro" in resultado) return setErro(resultado.erro);
      const jogador = jogadores.find((j) => j.id === jogadorId)?.nome ?? "Jogador";
      setEntregue({ jogador, usuario: resultado.usuario, senha });
    });
  }

  async function copiar() {
    if (!entregue) return;
    const usuario = entregue.usuario ?? "o e-mail que você já usa";
    const texto = `A Silent Machine\n${window.location.origin}/entrar\nUsuário: ${usuario}\nSenha nova: ${entregue.senha}`;
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Acesso copiado");
    } catch {
      toast.error("Não deu para copiar: anote a senha");
    }
  }

  return (
    <>
      <Button variant="outline" size="lg" onClick={() => setAberto(true)} className="font-heading text-base">
        <LockKeyhole aria-hidden /> Redefinir senha
      </Button>

      <Dialog open={aberto} onOpenChange={(abrir) => (abrir ? setAberto(true) : fechar())}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <LockKeyhole className="size-5 text-ouro" aria-hidden /> Redefinir senha
            </DialogTitle>
            <DialogDescription className="text-base">
              {entregue
                ? "Senha trocada. Agora passe a senha nova para o jogador."
                : "Para quando o jogador esquecer a senha. A antiga deixa de valer."}
            </DialogDescription>
          </DialogHeader>

          {entregue ? (
            <div className="flex flex-col gap-4" role="status">
              <dl className="flex flex-col gap-2 rounded-xl border border-ouro/40 bg-ouro/5 p-4 text-lg">
                <div>
                  <dt className="font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase">Jogador</dt>
                  <dd className="break-words">{entregue.jogador}</dd>
                </div>
                <div>
                  <dt className="font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase">Usuário</dt>
                  <dd className={entregue.usuario ? "font-sans break-all" : "break-words"}>
                    {entregue.usuario ?? "Conta antiga: entra com o e-mail que já usa"}
                  </dd>
                </div>
                <div>
                  <dt className="font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase">Senha nova</dt>
                  <dd className="font-sans break-all">{entregue.senha}</dd>
                </div>
              </dl>
              <p className="text-base text-muted-foreground">
                A senha não aparece de novo depois que você fechar esta janela.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" size="lg" onClick={fechar}>
                  Fechar
                </Button>
                <Button size="lg" onClick={copiar} className="font-heading text-base">
                  <Copy aria-hidden /> Copiar acesso
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={redefinir} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="senha_jogador" className="text-base">
                  Jogador
                </Label>
                <select
                  id="senha_jogador"
                  value={jogadorId}
                  onChange={(e) => {
                    setJogadorId(e.target.value);
                    setErro(null);
                  }}
                  required
                  className="h-10 w-full rounded-lg border border-input bg-input/30 px-2.5 text-lg pointer-coarse:h-11"
                >
                  <option value="">De quem é a senha…</option>
                  {jogadores.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.personagens.length ? `${j.nome} (${j.personagens.join("; ")})` : j.nome}
                    </option>
                  ))}
                </select>
              </div>
              {/* campo de texto, pelo mesmo motivo do "Novo jogador": o mestre confere o que digitou, e o navegador
                  não oferece guardar a senha do jogador por cima do login dele */}
              <Campo
                rotulo="Senha nova"
                name="senha_nova_jogador"
                type="text"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                minLength={6}
                maxLength={72}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-describedby="senha_nova_dica"
                required
              />
              <p id="senha_nova_dica" className="-mt-2 text-sm text-muted-foreground">
                Pelo menos 6 caracteres.
              </p>
              {erro && (
                <p role="alert" className="text-base text-instavel">
                  {erro}
                </p>
              )}
              <Button type="submit" size="lg" disabled={enviando} className="h-11 font-heading text-base">
                {enviando ? "Trocando…" : "Trocar a senha"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
