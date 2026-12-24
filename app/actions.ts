"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { COOKIE_MESA, obterSessao } from "@/lib/sessao";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { emailDoUsuario, emailParaEntrar, normalizarUsuario, problemaNoUsuario, usuarioDoEmail } from "@/lib/usuario";

export type EstadoForm = { erro?: string } | undefined;

const senhaNova = z
  .string()
  .min(6, "A senha precisa ter pelo menos 6 caracteres")
  .max(72, "A senha pode ter no máximo 72 caracteres");

// O login é por usuário e senha; o e-mail que o Auth guarda é interno (lib/usuario.ts) e nunca aparece na tela.
function traduzirErro(mensagem: string) {
  if (/invalid login credentials/i.test(mensagem)) return "Usuário ou senha incorretos";
  if (/already (been )?registered/i.test(mensagem)) return "Esse usuário já existe: escolha outro";
  if (/email not confirmed/i.test(mensagem)) return "Esta conta é antiga e o e-mail dela não foi confirmado";
  if (/rate limit/i.test(mensagem)) return "Muitas tentativas. Espere um pouco e tente de novo";
  return mensagem;
}

export async function entrar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = emailParaEntrar(String(form.get("usuario") ?? ""));
  const senha = String(form.get("senha") ?? "");
  // um usuário mal escrito não existe: a resposta é a mesma de uma senha errada
  if (!email || !senha) return { erro: "Usuário ou senha incorretos" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: traduzirErro(error.message) };
  redirect("/");
}

export async function cadastrar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const nome = String(form.get("nome") ?? "").trim();
  if (!nome) return { erro: "Diga como quer ser chamado na mesa" };
  const usuario = normalizarUsuario(String(form.get("usuario") ?? ""));
  const problema = problemaNoUsuario(usuario);
  if (problema) return { erro: problema };
  const senha = senhaNova.safeParse(form.get("senha"));
  if (!senha.success) return { erro: senha.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: emailDoUsuario(usuario),
    password: senha.data,
    options: { data: { nome } },
  });
  if (error) return { erro: traduzirErro(error.message) };
  if (!data.session) {
    // o e-mail interno não recebe mensagem: com a confirmação ligada, ninguém consegue entrar
    return { erro: "O Supabase pediu confirmação por e-mail, e o login por usuário não usa e-mail. Desligue o \"Confirm email\" no painel." };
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
  personagem: z.string().trim().min(1, "Dê um nome ao personagem").max(80, "Nome do personagem muito longo"),
  jogador: z.string().trim().min(1, "Diga o nome do jogador").max(60, "Nome do jogador muito longo"),
  senha: senhaNova,
});

// `usuario` volta como ficou gravado (minúsculo, sem espaços): é o que o mestre passa para o jogador
export type ResultadoAcesso = { ok: true; usuario: string } | { erro: string };

// O mestre cria o acesso (usuário e senha) e a ficha do jogador de uma vez; depois passa o acesso para ele.
// A conta nasce com a secret key (lib/supabase/admin.ts); a ficha nasce pela sessão do mestre, e é o banco
// (criar_ficha_para) que confere se ele é mesmo o mestre da mesa.
export async function criarAcessoDoJogador(dados: {
  campanhaId: string;
  jogador: string;
  personagem: string;
  usuario: string;
  senha: string;
}): Promise<ResultadoAcesso> {
  const sessao = await obterSessao();
  if (!sessao) return { erro: "Sua sessão acabou. Entre de novo." };
  const mesa = sessao.mesas.find((m) => m.id === dados.campanhaId && m.papel === "mestre");
  if (!mesa) return { erro: "Só o mestre da mesa cria o acesso de um jogador" };

  const lido = novoAcesso.safeParse(dados);
  if (!lido.success) return { erro: lido.error.issues[0].message };
  const { jogador, personagem, senha } = lido.data;
  const usuario = normalizarUsuario(dados.usuario);
  const problema = problemaNoUsuario(usuario);
  if (problema) return { erro: problema };
  const email = emailDoUsuario(usuario);

  const admin = criarClienteAdmin();
  if (!admin) return { erro: "Falta a variável SUPABASE_SECRET_KEY no servidor (na Vercel e no .env.local)" };

  const { data: criado, error: erroConta } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true, // o e-mail é interno e não recebe mensagem: a conta já nasce confirmada
    user_metadata: { nome: jogador },
  });
  if (erroConta || !criado.user) {
    return { erro: traduzirErro(erroConta?.message ?? "Não foi possível criar a conta") };
  }
  const novoId = criado.user.id;

  // não pode sobrar acesso sem ficha: se algo falhar daqui para a frente, a conta é apagada
  async function desfazer(mensagem: string): Promise<ResultadoAcesso> {
    const { error } = await admin!.auth.admin.deleteUser(novoId);
    return { erro: error ? `${mensagem} (e o usuário ${usuario} ficou criado: apague a conta ${email} no painel do Supabase)` : mensagem };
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

  return { ok: true, usuario };
}

// `usuario` é null nas contas antigas, que entram com o e-mail: o e-mail do jogador não é mostrado ao mestre
export type ResultadoSenha = { ok: true; usuario: string | null } | { erro: string };

// O mestre troca a senha de um jogador que a esqueceu (não há e-mail para recuperar). Quem decide se pode é o banco
// (pode_redefinir_senha), com a sessão do mestre; só depois do "sim" a secret key faz a troca.
export async function redefinirSenhaDoJogador(dados: { jogadorId: string; senha: string }): Promise<ResultadoSenha> {
  const sessao = await obterSessao();
  if (!sessao) return { erro: "Sua sessão acabou. Entre de novo." };
  const lido = z.object({ jogadorId: z.uuid("Escolha o jogador"), senha: senhaNova }).safeParse(dados);
  if (!lido.success) return { erro: lido.error.issues[0].message };
  const { jogadorId, senha } = lido.data;

  const supabase = await createClient();
  const { data: pode, error: erroPermissao } = await supabase.rpc("pode_redefinir_senha", { p_jogador: jogadorId });
  if (erroPermissao) return { erro: erroPermissao.message };
  if (pode !== true) {
    return { erro: "Você não pode redefinir esta senha: só a de jogadores que jogam nas suas mesas e não são mestres" };
  }

  const admin = criarClienteAdmin();
  if (!admin) return { erro: "Falta a variável SUPABASE_SECRET_KEY no servidor (na Vercel e no .env.local)" };
  const { data, error } = await admin.auth.admin.updateUserById(jogadorId, { password: senha });
  if (error || !data.user) return { erro: traduzirErro(error?.message ?? "Não foi possível trocar a senha") };

  return { ok: true, usuario: usuarioDoEmail(data.user.email ?? "") };
}
