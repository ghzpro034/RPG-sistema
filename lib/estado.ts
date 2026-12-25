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
  Morrendo: "text-morrendo-texto",
};

export const fundoDoEstado: Record<Estado, string> = {
  Estável: "bg-estavel",
  Ferido: "bg-ferido",
  Instável: "bg-instavel",
  Morrendo: "bg-morrendo",
};

// a bandeira: a de Morrendo guarda o vermelho escuro por dentro
export const bandeiraDoEstado: Record<Estado, string> = {
  Estável: "fill-estavel text-estavel",
  Ferido: "fill-ferido text-ferido",
  Instável: "fill-instavel text-instavel",
  Morrendo: "fill-morrendo text-morrendo-texto",
};

// Por que Recuperar Foco não dá agora (null = dá). É a mesma regra de recuperar_foco, que continua decidindo no banco:
// só Estável, e o Órfão também quando Ferido.
export function motivoSemFoco(estado: Estado, pe: number, peMax: number, orfao: boolean): string | null {
  if (estado === "Morrendo") return "Morrendo não age.";
  if (estado === "Instável" || (estado === "Ferido" && !orfao)) return `${estado} não recupera foco.`;
  if (pe >= peMax) return "O PE já está no máximo.";
  return null;
}

// o que cada estado impõe em combate (Compêndio)
export const EFEITO_DO_ESTADO: Record<Estado, string> = {
  Estável: "Capacidade total.",
  Ferido: "Desvantagem em ações complexas. Sem Recuperar Foco e sem Preparação Analítica.",
  Instável: "Só ações simples, com desvantagem geral. Qualquer dano leva a vida a 0.",
  Morrendo: "Não age; depende de resgate. Qualquer ataque agora é a morte.",
};
