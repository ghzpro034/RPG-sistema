"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { COOKIE_MESA, obterSessao } from "@/lib/sessao";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type EstadoForm = { erro?: string } | undefined;

const credenciais = z.object({
  email: z.email("E-mail inválido"),
  senha: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres"),
});

function traduzirErro(mensagem: string) {
  if (/invalid login credentials/i.test(mensagem)) return "E-mail ou senha incorretos";
  if (/already (been )?registered/i.test(mensagem)) return "Esse e-mail já tem uma conta";
  if (/email not confirmed/i.test(mensagem)) return "Confirme o e-mail antes de entrar";
  if (/rate limit/i.test(mensagem)) return "Muitas tentativas. Espere um pouco e tente de novo";
  return mensagem;
}

export async function entrar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const dados = credenciais.safeParse({ email: form.get("email"), senha: form.get("senha") });
  if (!dados.success) return { erro: dados.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: dados.data.email,
    password: dados.data.senha,
  });
  if (error) return { erro: traduzirErro(error.message) };
  redirect("/");
}

export async function cadastrar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const nome = String(form.get("nome") ?? "").trim();
  if (!nome) return { erro: "Diga como quer ser chamado na mesa" };
  const dados = credenciais.safeParse({ email: form.get("email"), senha: form.get("senha") });
  if (!dados.success) return { erro: dados.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: dados.data.email,
    password: dados.data.senha,
    options: { data: { nome } },
  });
  if (error) return { erro: traduzirErro(error.message) };
  if (!data.session) {
    return { erro: "Conta criada, mas o Supabase pediu confirmação por e-mail. Desligue o \"Confirm email\" no painel." };
  }
  redirect("/comecar");
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/entrar");
}

export async function criarCampanha(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const nome = String(form.get("nome") ?? "").trim();
  if (!nome) return { erro: "Dê um nome para a mesa" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("criar_campanha", { p_nome: nome });
  if (error) return { erro: error.message };
  await abrirMesa((data as { id: string }).id);
  redirect("/mesa");
}

// guarda qual mesa está aberta (o usuário pode estar em várias)
async function abrirMesa(id: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_MESA, id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

export async function trocarMesa(form: FormData) {
  const id = String(form.get("mesa") ?? "");
  if (id) await abrirMesa(id);
  revalidatePath("/", "layout");
  redirect("/");
}

const novoAcesso = z.object({
  jogador: z.string().trim().min(1, "Diga o nome do jogador").max(60, "Nome do jogador muito longo"),
  personagem: z.string().trim().min(1, "Dê um nome ao personagem").max(80, "Nome do personagem muito longo"),
  email: z.string().trim().pipe(z.email("E-mail inválido")),
  senha: z
    .string()
    .min(6, "A senha precisa ter pelo menos 6 caracteres")
    .max(72, "A senha pode ter no máximo 72 caracteres"),
});

export type ResultadoAcesso = { ok: true } | { erro: string };

// O mestre cria o acesso (e-mail e senha) e a ficha do jogador de uma vez; depois passa o acesso para ele.
// A conta nasce com a secret key (lib/supabase/admin.ts); a ficha nasce pela sessão do mestre, e é o banco
// (criar_ficha_para) que confere se ele é mesmo o mestre da mesa.
export async function criarAcessoDoJogador(dados: {
  campanhaId: string;
  jogador: string;
  personagem: string;
  email: string;
  senha: string;
}): Promise<ResultadoAcesso> {
  const sessao = await obterSessao();
  if (!sessao) return { erro: "Sua sessão acabou. Entre de novo." };
  const mesa = sessao.mesas.find((m) => m.id === dados.campanhaId && m.papel === "mestre");
  if (!mesa) return { erro: "Só o mestre da mesa cria o acesso de um jogador" };

  const lido = novoAcesso.safeParse(dados);
  if (!lido.success) return { erro: lido.error.issues[0].message };
  const { jogador, personagem, email, senha } = lido.data;

  const admin = criarClienteAdmin();
  if (!admin) return { erro: "Falta a variável SUPABASE_SECRET_KEY no servidor (na Vercel e no .env.local)" };

  const { data: criado, error: erroConta } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true, // o jogador entra direto, sem e-mail de confirmação
    user_metadata: { nome: jogador },
  });
  if (erroConta || !criado.user) {
    return { erro: traduzirErro(erroConta?.message ?? "Não foi possível criar a conta") };
  }
  const novoId = criado.user.id;

  // não pode sobrar acesso sem ficha: se algo falhar daqui para a frente, a conta é apagada
  async function desfazer(mensagem: string): Promise<ResultadoAcesso> {
    const { error } = await admin!.auth.admin.deleteUser(novoId);
    return { erro: error ? `${mensagem} (e a conta ${email} ficou criada: apague no painel do Supabase)` : mensagem };
  }

  // registra qual mestre criou a conta: é isso que deixa o banco aceitar a ficha logo abaixo
  const { data: marcado, error: erroMarca } = await admin
    .from("profiles")
    .update({ criado_por: sessao.userId })
    .eq("id", novoId)
    .select("id");
  if (erroMarca || !marcado?.length) {
    return desfazer(erroMarca?.message ?? "Não foi possível registrar o jogador");
  }

  const supabase = await createClient();
  const { error: erroFicha } = await supabase.rpc("criar_ficha_para", {
    p_campanha: mesa.id,
    p_dono: novoId,
    p_nome: personagem,
  });
  if (erroFicha) return desfazer(erroFicha.message);

  return { ok: true };
}
