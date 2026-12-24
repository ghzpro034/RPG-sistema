import { assinar } from "@/lib/conteudo";
import type { Personagem, Raridade, Rolagem, UsoCarta } from "@/lib/ficha-tipos";
import { createClient } from "@/lib/supabase/server";

export type CardPersonagem = Pick<
  Personagem,
  | "id"
  | "dono_id"
  | "nome"
  | "vida"
  | "vida_max"
  | "pe"
  | "pe_max"
  | "corrupcao"
  | "defesa"
  | "congelado"
  | "retrato_path"
  | "limiar_instavel"
  | "limiar_ferido"
  | "limite_congelado"
  | "sinergia"
> & { jogador: string; retratoUrl: string | null; itens: number };

export type Alteracao = {
  id: number;
  personagem_id: string | null;
  autor_id: string | null;
  tabela: string;
  campo: string;
  de: string | null;
  para: string | null;
  created_at: string;
};

/** personagem que morreu nesta mesa: fica no memorial, e o mestre pode trazer de volta */
export type Falecido = {
  id: string;
  dono_id: string;
  nome: string;
  jogador: string;
  retratoUrl: string | null;
  morto_em: string;
  epitafio: string | null;
};

/** personagem que está em outra mesa deste mestre e pode ser trazido para esta */
export type Disponivel = { id: string; nome: string; mesas: string[] };

/** jogador desta mesa (com ficha, sem ficha ou no memorial), para o mestre redefinir a senha */
export type Jogador = { id: string; nome: string; personagens: string[] };

/** jogador que já tem acesso e está sem ficha viva nesta mesa (o personagem morreu, ou a ficha ainda não nasceu) */
export type SemFicha = { id: string; nome: string };

export type DadosMesa = {
  personagens: CardPersonagem[];
  rolagens: Rolagem[];
  /** traumas, caminhos e outras cartas pagas pelos jogadores (aparecem junto das rolagens) */
  usos: UsoCarta[];
  alteracoes: Alteracao[];
  itens: { id: string; nome: string; raridade: Raridade }[];
  /** nome de cada membro da mesa, para dizer quem mudou o quê */
  autores: Record<string, string>;
  disponiveis: Disponivel[];
  /** quem pode ganhar uma ficha nova sem criar outro acesso */
  semFicha: SemFicha[];
  /** todos os jogadores daqui, sem repetir */
  jogadores: Jogador[];
  memorial: Falecido[];
  /** quando o servidor montou estes dados: a Mesa remonta a cada carga nova (ex.: depois de reconectar) */
  carregadoEm: string;
};

type LinhaPersonagem = Omit<CardPersonagem, "jogador" | "retratoUrl" | "itens"> & {
  profiles: { nome: string } | null;
  inventario: { count: number }[];
};

// Tudo o que o painel do mestre mostra ao abrir; depois o Realtime mantém em dia.
export async function carregarMesa(campanhaId: string, mestreId: string, outrasMesas: string[]): Promise<DadosMesa> {
  const supabase = await createClient();
  const respostas = await Promise.all([
      supabase
        .from("mesa_personagens")
        .select(
          "personagens!inner(id, dono_id, nome, vida, vida_max, pe, pe_max, corrupcao, defesa, congelado, retrato_path, limiar_instavel, limiar_ferido, limite_congelado, sinergia, profiles(nome), inventario(count))",
        )
        .eq("campanha_id", campanhaId)
        .is("personagens.morto_em", null),
      supabase
        .from("mesa_personagens")
        .select("personagens!inner(id, dono_id, nome, retrato_path, morto_em, epitafio, profiles(nome))")
        .eq("campanha_id", campanhaId)
        .not("personagens.morto_em", "is", null),
      supabase.from("rolagens").select("*").eq("campanha_id", campanhaId).order("created_at", { ascending: false }).limit(20),
      supabase.from("usos_carta").select("*").eq("campanha_id", campanhaId).order("created_at", { ascending: false }).limit(20),
      supabase.from("itens").select("id, nome, raridade").eq("mestre_id", mestreId).order("nome"),
      supabase.from("membros").select("user_id, papel, profiles(nome)").eq("campanha_id", campanhaId),
      outrasMesas.length
        ? supabase
            .from("mesa_personagens")
            .select("personagem_id, personagens!inner(nome), campanhas(nome)")
            .in("campanha_id", outrasMesas)
            .is("personagens.morto_em", null)
        : Promise.resolve({ data: [] as never[], error: null }),
    ]);
  // uma falha do banco vai para a tela de erro, em vez de parecer uma mesa vazia
  const falha = respostas.find((r) => r.error)?.error;
  if (falha) throw new Error(falha.message);
  const [{ data: linhas }, { data: mortos }, { data: rolagens }, { data: usos }, { data: itens }, { data: membros }, { data: deOutras }] =
    respostas;

  // sem os tipos gerados do banco, o supabase-js tipa as relações como lista
  const personagens = (linhas ?? [])
    .map((l) => l.personagens as unknown as LinhaPersonagem | null)
    .filter((p): p is LinhaPersonagem => Boolean(p))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const aqui = new Set(personagens.map((p) => p.id));

  type LinhaMorto = { id: string; dono_id: string; nome: string; retrato_path: string | null; morto_em: string; epitafio: string | null; profiles: { nome: string } | null };
  const falecidos = (mortos ?? [])
    .map((l) => l.personagens as unknown as LinhaMorto | null)
    .filter((p): p is LinhaMorto => Boolean(p))
    .sort((a, b) => b.morto_em.localeCompare(a.morto_em));

  const [urls, { data: alteracoes, error: erroHistorico }] = await Promise.all([
    assinar(supabase, [...personagens, ...falecidos].map((p) => p.retrato_path)),
    aqui.size
      ? supabase.from("alteracoes").select("*").in("personagem_id", [...aqui]).order("id", { ascending: false }).limit(30)
      : Promise.resolve({ data: [] as Alteracao[], error: null }),
  ]);
  if (erroHistorico) throw new Error(erroHistorico.message);

  // quem está nas outras mesas e ainda não está aqui, com o nome das mesas de onde vem
  const disponiveis = new Map<string, Disponivel>();
  for (const linha of (deOutras ?? []) as { personagem_id: string; personagens: unknown; campanhas: unknown }[]) {
    if (aqui.has(linha.personagem_id)) continue;
    const nome = (linha.personagens as { nome: string } | null)?.nome;
    const mesa = (linha.campanhas as { nome: string } | null)?.nome;
    if (!nome) continue;
    const atual = disponiveis.get(linha.personagem_id) ?? { id: linha.personagem_id, nome, mesas: [] };
    if (mesa) atual.mesas.push(mesa);
    disponiveis.set(linha.personagem_id, atual);
  }

  // quem já tem acesso e está sem ficha viva aqui: jogadores da mesa sem ficha e donos de fichas do memorial
  const comFicha = new Set(personagens.map((p) => p.dono_id));
  const semFicha = new Map<string, SemFicha>();
  for (const m of membros ?? []) {
    if (m.papel !== "player" || comFicha.has(m.user_id)) continue;
    semFicha.set(m.user_id, { id: m.user_id, nome: (m.profiles as unknown as { nome: string } | null)?.nome ?? "Jogador" });
  }
  for (const f of falecidos) {
    if (comFicha.has(f.dono_id) || semFicha.has(f.dono_id)) continue;
    semFicha.set(f.dono_id, { id: f.dono_id, nome: f.profiles?.nome ?? "Jogador" });
  }

  // todos os jogadores daqui, cada um com os personagens dele (o do memorial entra depois do vivo)
  const jogadores = new Map<string, Jogador>();
  const juntar = (id: string, nome: string, personagem?: string) => {
    if (id === mestreId) return;
    const atual = jogadores.get(id) ?? { id, nome, personagens: [] };
    if (personagem) atual.personagens.push(personagem);
    jogadores.set(id, atual);
  };
  for (const p of personagens) juntar(p.dono_id, p.profiles?.nome ?? "Jogador", p.nome);
  for (const f of falecidos) juntar(f.dono_id, f.profiles?.nome ?? "Jogador", `${f.nome}, no memorial`);
  for (const j of semFicha.values()) juntar(j.id, j.nome);

  return {
    jogadores: [...jogadores.values()].sort((a, b) => a.nome.localeCompare(b.nome)),
    personagens: personagens.map(({ profiles, inventario, ...p }) => ({
      ...p,
      jogador: profiles?.nome ?? "Jogador",
      itens: inventario?.[0]?.count ?? 0,
      retratoUrl: p.retrato_path ? (urls.get(p.retrato_path) ?? null) : null,
    })),
    rolagens: (rolagens ?? []) as Rolagem[],
    usos: (usos ?? []) as UsoCarta[],
    alteracoes: (alteracoes ?? []) as Alteracao[],
    itens: (itens ?? []) as DadosMesa["itens"],
    autores: Object.fromEntries(
      (membros ?? []).map((m) => [m.user_id, (m.profiles as unknown as { nome: string } | null)?.nome ?? "?"]),
    ),
    disponiveis: [...disponiveis.values()].sort((a, b) => a.nome.localeCompare(b.nome)),
    semFicha: [...semFicha.values()].sort((a, b) => a.nome.localeCompare(b.nome)),
    carregadoEm: new Date().toISOString(),
    memorial: falecidos.map(({ profiles, retrato_path, ...p }) => ({
      ...p,
      jogador: profiles?.nome ?? "Jogador",
      retratoUrl: retrato_path ? (urls.get(retrato_path) ?? null) : null,
    })),
  };
}
