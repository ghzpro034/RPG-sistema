export type Estado = "Estável" | "Ferido" | "Instável" | "Morrendo";

// Derivado da vida, nunca salvo (Compêndio): 0 Morrendo; abaixo do limiar da ficha Instável;
// abaixo do limite de Ferido (50% da vida máxima, ou o que o mestre pôs na ficha) Ferido; senão Estável.
export function estadoDe(vida: number, vidaMax: number, limiarInstavel: number, limiarFerido: number | null): Estado {
  if (vida <= 0) return "Morrendo";
  if (vida < limiarInstavel) return "Instável";
  if (vida < limiteDeFerido(vidaMax, limiarFerido)) return "Ferido";
  return "Estável";
}

// Ferido é "menos que" este número. Sem um número na ficha vale o "abaixo de 50%" em inteiro: com 25 de vida,
// Ferido é 12 ou menos (menos de 13). O banco usa a mesma conta em recuperar_foco.
export function limiteDeFerido(vidaMax: number, limiarFerido: number | null) {
  return limiarFerido ?? Math.ceil(vidaMax / 2);
}

export const corDoEstado: Record<Estado, string> = {
  Estável: "text-estavel",
  Ferido: "text-ferido",
  Instável: "text-instavel",
  Morrendo: "text-morrendo",
};

export const fundoDoEstado: Record<Estado, string> = {
  Estável: "bg-estavel",
  Ferido: "bg-ferido",
  Instável: "bg-instavel",
  Morrendo: "bg-morrendo",
};

// o que cada estado impõe em combate (Compêndio)
export const EFEITO_DO_ESTADO: Record<Estado, string> = {
  Estável: "Capacidade total.",
  Ferido: "Desvantagem em ações complexas. Sem Recuperar Foco e sem Preparação Analítica.",
  Instável: "Só ações simples, com desvantagem geral. Qualquer dano leva a vida a 0.",
  Morrendo: "Não age; depende de resgate. Qualquer ataque agora é a morte.",
};
