"use client";

import { Sun } from "lucide-react";
import { cn } from "cn";
import { useEffect, useState, useSyncExternalStore } from "react";

const CHAVE = "asm_tela_acesa";
const semAssinatura = () => () => {};

function lerGuardada() {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
}

// No celular, a tela apaga no meio da sessão. Este botão pede ao aparelho para não apagar enquanto a ficha
// estiver aberta; a escolha fica guardada nele. Só aparece em tela de toque e onde o navegador permite.
export function TelaAcesa() {
  const suporta = useSyncExternalStore(semAssinatura, () => "wakeLock" in navigator, () => false);
  const guardada = useSyncExternalStore(semAssinatura, lerGuardada, () => false);
  const [escolhida, setEscolhida] = useState<boolean | null>(null);
  const ligada = escolhida ?? guardada;

  useEffect(() => {
    if (!ligada || !("wakeLock" in navigator)) return;
    let ativo = true;
    let trava: WakeLockSentinel | null = null;
    // o aparelho solta a trava quando o app sai da frente: pede de novo ao voltar
    async function pedir() {
      if (document.visibilityState !== "visible") return;
      try {
        const nova = await navigator.wakeLock.request("screen");
        if (ativo) trava = nova;
        else void nova.release();
      } catch {
        // pouca bateria ou o sistema não deixou: a tela segue como estava
      }
    }
    void pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      ativo = false;
      document.removeEventListener("visibilitychange", pedir);
      void trava?.release();
    };
  }, [ligada]);

  if (!suporta) return null;

  function alternar() {
    setEscolhida(!ligada);
    try {
      localStorage.setItem(CHAVE, ligada ? "0" : "1");
    } catch {
      // sem armazenamento a escolha vale só até recarregar
    }
  }

  return (
    <button
      type="button"
      aria-pressed={ligada}
      onClick={alternar}
      className={cn(
        "hidden min-h-11 items-center gap-2 self-center rounded-lg border px-3 text-base pointer-coarse:flex",
        ligada ? "border-ouro bg-ouro/15 text-ouro" : "border-border text-muted-foreground",
      )}
    >
      <Sun className="size-4" aria-hidden />
      {ligada ? "Tela sempre acesa" : "Manter a tela acesa"}
    </button>
  );
}
