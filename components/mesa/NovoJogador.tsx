"use client";

import { Copy, KeyRound } from "lucide-react";
import { cn } from "cn";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { criarAcessoDoJogador } from "@/app/actions";
import { Campo } from "@/components/Campo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { SemFicha } from "@/lib/mesa";
import { createClient } from "@/lib/supabase/client";
import { DICA_DO_USUARIO, USUARIO_MAX, USUARIO_MIN } from "@/lib/usuario";

type Modo = "novo" | "existente";
type Entregue = { personagem: string; usuario: string; senha: string };

// Quem cria o acesso do jogador é o mestre: a ficha nasce aqui, com o usuário e a senha, e depois ele passa
// o acesso para o jogador. Quem já tem acesso e ficou sem ficha (o personagem morreu) ganha só a ficha nova.
export function NovoJogador({ campanhaId, semFicha }: { campanhaId: string; semFicha: SemFicha[] }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [modo, setModo] = useState<Modo>("novo");
  const [jogador, setJogador] = useState("");
  const [personagem, setPersonagem] = useState("");
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [donoId, setDonoId] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [entregue, setEntregue] = useState<Entregue | null>(null);
  const [enviando, iniciar] = useTransition();

  // ao fechar, nada fica guardado: nem o que foi digitado, nem a senha entregue
  function fechar() {
    setAberto(false);
    setModo("novo");
    setJogador("");
    setPersonagem("");
    setUsuario("");
    setSenha("");
    setDonoId("");
    setErro(null);
    setEntregue(null);
  }

  function criarAcesso(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    iniciar(async () => {
      const resultado = await criarAcessoDoJogador({ campanhaId, jogador, personagem, usuario, senha });
      if ("erro" in resultado) return setErro(resultado.erro);
      setEntregue({ personagem: personagem.trim(), usuario: resultado.usuario, senha });
      router.refresh();
    });
  }

  function criarFicha(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    iniciar(async () => {
      const { error } = await supabase.rpc("criar_ficha_para", {
        p_campanha: campanhaId,
        p_dono: donoId,
        p_nome: personagem,
      });
      if (error) return setErro(error.message);
      toast.success(`Ficha de ${personagem.trim()} criada`);
      fechar();
      router.refresh();
    });
  }

  async function copiar() {
    if (!entregue) return;
    const texto = `A Silent Machine\n${window.location.origin}/entrar\nUsuário: ${entregue.usuario}\nSenha: ${entregue.senha}`;
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Acesso copiado");
    } catch {
      toast.error("Não deu para copiar: anote o usuário e a senha");
    }
  }

  const campoPersonagem = (
    <Campo
      rotulo="Nome do personagem"
      name="acesso_personagem"
      value={personagem}
      onChange={(e) => setPersonagem(e.target.value)}
      maxLength={80}
      autoComplete="off"
      required
    />
  );
  const mensagemDeErro = erro && (
    <p role="alert" className="text-base text-instavel">
      {erro}
    </p>
  );

  return (
    <>
      <Button size="lg" onClick={() => setAberto(true)} className="font-heading text-base">
        <KeyRound aria-hidden /> Novo jogador
      </Button>

      <Dialog open={aberto} onOpenChange={(abrir) => (abrir ? setAberto(true) : fechar())}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <KeyRound className="size-5 text-ouro" aria-hidden /> Novo jogador
            </DialogTitle>
            <DialogDescription className="text-base">
              {entregue
                ? "A ficha já está na mesa. Agora passe o acesso para o jogador."
                : "A ficha nasce aqui, pelas suas mãos. Depois você passa o usuário e a senha para o jogador."}
            </DialogDescription>
          </DialogHeader>

          {entregue ? (
            <div className="flex flex-col gap-4" role="status">
              <dl className="flex flex-col gap-2 rounded-xl border border-ouro/40 bg-ouro/5 p-4 text-lg">
                <div>
                  <dt className="font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase">Personagem</dt>
                  <dd className="break-words">{entregue.personagem}</dd>
                </div>
                <div>
                  <dt className="font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase">Usuário</dt>
                  <dd className="font-sans break-all">{entregue.usuario}</dd>
                </div>
                <div>
                  <dt className="font-rotulo text-xs tracking-[0.2em] text-muted-foreground uppercase">Senha</dt>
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
            <>
              {semFicha.length > 0 && (
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Quem vai jogar">
                  {(
                    [
                      { valor: "novo", rotulo: "Acesso novo" },
                      { valor: "existente", rotulo: "Já tem acesso" },
                    ] as { valor: Modo; rotulo: string }[]
                  ).map(({ valor, rotulo }) => (
                    <button
                      key={valor}
                      type="button"
                      aria-pressed={modo === valor}
                      onClick={() => {
                        setModo(valor);
                        setErro(null);
                      }}
                      className={cn(
                        "min-h-10 rounded-md border px-3 text-base transition-colors pointer-coarse:min-h-11",
                        modo === valor
                          ? "border-ouro bg-ouro text-primary-foreground"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              )}

              {modo === "novo" ? (
                <form onSubmit={criarAcesso} className="flex flex-col gap-4">
                  {campoPersonagem}
                  <Campo
                    rotulo="Nome do jogador"
                    name="acesso_jogador"
                    value={jogador}
                    onChange={(e) => setJogador(e.target.value)}
                    maxLength={60}
                    autoComplete="off"
                    required
                  />
                  <Campo
                    rotulo="Usuário do jogador"
                    name="acesso_usuario"
                    value={usuario}
                    onChange={(e) => setUsuario(e.target.value)}
                    minLength={USUARIO_MIN}
                    maxLength={USUARIO_MAX}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-describedby="acesso_usuario_dica"
                    required
                  />
                  <p id="acesso_usuario_dica" className="-mt-2 text-sm text-muted-foreground">
                    {DICA_DO_USUARIO}
                  </p>
                  {/* campo de texto, e não de senha: o mestre confere o que digitou, e o navegador não oferece
                      guardar a senha do jogador por cima do login do próprio mestre */}
                  <Campo
                    rotulo="Senha do jogador"
                    name="acesso_senha"
                    type="text"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    minLength={6}
                    maxLength={72}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-describedby="acesso_senha_dica"
                    required
                  />
                  <p id="acesso_senha_dica" className="-mt-2 text-sm text-muted-foreground">
                    Pelo menos 6 caracteres. É com ela que o jogador entra.
                  </p>
                  {mensagemDeErro}
                  <Button type="submit" size="lg" disabled={enviando} className="h-11 font-heading text-base">
                    {enviando ? "Criando…" : "Criar ficha e acesso"}
                  </Button>
                </form>
              ) : (
                <form onSubmit={criarFicha} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="acesso_dono" className="text-base">
                      Jogador
                    </Label>
                    <select
                      id="acesso_dono"
                      value={donoId}
                      onChange={(e) => setDonoId(e.target.value)}
                      required
                      className="h-10 w-full rounded-lg border border-input bg-input/30 px-2.5 text-lg pointer-coarse:h-11"
                    >
                      <option value="">Quem vai ganhar a ficha…</option>
                      {semFicha.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                  {campoPersonagem}
                  <p className="-mt-2 text-sm text-muted-foreground">
                    O jogador continua entrando com o usuário e a senha que já tem.
                  </p>
                  {mensagemDeErro}
                  <Button type="submit" size="lg" disabled={enviando} className="h-11 font-heading text-base">
                    {enviando ? "Criando…" : "Criar ficha"}
                  </Button>
                </form>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
