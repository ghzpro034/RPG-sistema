import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { criarCampanha, sair } from "@/app/actions";
import { Campo } from "@/components/Campo";
import { Formulario } from "@/components/Formulario";
import { Moldura } from "@/components/Moldura";
import { Button, buttonVariants } from "@/components/ui/button";
import { destinoDe, obterSessao } from "@/lib/sessao";
import { createClient } from "@/lib/supabase/server";
import { CarregandoTela } from "@/components/Estados";

// Quem chega aqui ainda não tem para onde ir: um mestre sem mesa, ou um jogador sem ficha.
// A ficha e o acesso do jogador nascem pelas mãos do mestre (Mesa → Novo jogador), então o jogador só espera.
async function Conteudo() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/entrar");

  // já está na mesa e com ficha (ou é o mestre): nada a fazer aqui
  const destino = destinoDe(sessao);
  if (destino !== "/comecar") redirect(destino);

  const supabase = await createClient();
  const [{ data: perfil }, { data: falecido }] = await Promise.all([
    supabase.from("profiles").select("criado_por").eq("id", sessao.userId).maybeSingle(),
    supabase
      .from("personagens")
      .select("nome")
      .eq("dono_id", sessao.userId)
      .not("morto_em", "is", null)
      .order("morto_em", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  // é jogador quem está numa mesa, teve o acesso criado por um mestre ou já teve uma ficha
  if (sessao.campanha || perfil?.criado_por || falecido) {
    return (
      <Moldura titulo="Sua ficha">
        <div className="flex flex-col gap-5 text-center text-lg">
          <p className="text-muted-foreground">
            {falecido ? (
              <>
                <span className="text-foreground">{falecido.nome}</span> está no memorial. Quem cria a sua
                próxima ficha é o mestre.
              </>
            ) : sessao.campanha ? (
              <>
                Você está em <span className="text-foreground">{sessao.campanha.nome}</span>, mas ainda sem
                ficha. Quem cria a ficha é o mestre.
              </>
            ) : (
              "Você ainda não tem ficha. Quem cria a ficha é o mestre."
            )}
          </p>
          <p className="text-muted-foreground">Quando ela estiver pronta, é só abrir o app de novo.</p>
          <Link href="/" className={buttonVariants({ size: "lg", className: "h-11 font-heading text-base" })}>
            Ver se a ficha chegou
          </Link>
          <form action={sair}>
            <Button type="submit" variant="ghost" size="lg" className="h-11 w-full text-base">
              Sair
            </Button>
          </form>
        </div>
      </Moldura>
    );
  }

  return (
    <Moldura titulo={`Olá, ${sessao.nome}`}>
      <div className="flex flex-col gap-6">
        <div>
          <h2 className="mb-3 text-lg text-ouro">Vou mestrar</h2>
          <Formulario acao={criarCampanha} botao="Criar mesa">
            <Campo rotulo="Nome da mesa" name="nome" required />
          </Formulario>
        </div>
        <p className="border-t border-border pt-5 text-center text-base text-muted-foreground">
          Vai jogar? Quem cria o acesso e a ficha do jogador é o mestre: peça a ele o seu usuário e a sua senha.
        </p>
      </div>
    </Moldura>
  );
}

export default function ComecarPage() {
  return (
    <Suspense fallback={<CarregandoTela />}>
      <Conteudo />
    </Suspense>
  );
}
