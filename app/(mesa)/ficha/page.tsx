import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DicaInstalar } from "@/components/DicaInstalar";
import { Companheiros } from "@/components/ficha/Companheiros";
import { Ficha } from "@/components/ficha/Ficha";
import { carregarFicha } from "@/lib/ficha";
import { obterSessao } from "@/lib/sessao";
import { EsqueletoFicha } from "@/components/Estados";

async function MinhaFicha() {
  const sessao = await obterSessao();
  if (!sessao?.personagemId || !sessao.campanha) redirect("/");

  const dados = await carregarFicha(sessao.personagemId, {
    mestreId: sessao.papel === "mestre" ? sessao.userId : null,
    campanhaAtual: sessao.campanha.id,
  });
  if (!dados) redirect("/");

  return (
    <div className="flex flex-col gap-6">
      <DicaInstalar />
      <Ficha dados={dados}>
        {/* no fim da página, para a ficha começar na primeira tela; carregam à parte, para não atrasá-la */}
        <Suspense>
          <Companheiros campanhaId={sessao.campanha.id} />
        </Suspense>
      </Ficha>
    </div>
  );
}

export default function FichaPage() {
  return (
    <Suspense fallback={<EsqueletoFicha />}>
      <MinhaFicha />
    </Suspense>
  );
}
