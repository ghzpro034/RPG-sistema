// O login é por nome de usuário e senha, mas o Supabase Auth só conhece e-mail. Cada usuário vira um e-mail
// interno, que ninguém vê e que nunca recebe mensagem: "baku" → "baku@usuario.asilentmachine.invalid"
// (".invalid" é um final reservado, que não existe na internet). A unicidade do usuário é a do e-mail no Auth.

export const DOMINIO_DO_USUARIO = "usuario.asilentmachine.invalid";

export const USUARIO_MIN = 3;
export const USUARIO_MAX = 20;
export const DICA_DO_USUARIO = "De 3 a 20 letras minúsculas ou números, sem espaço nem acento. Pode ter ponto, hífen e _ no meio.";

// começa e termina com letra ou número; ponto, hífen e _ só no meio e nunca dois seguidos
const FORMATO = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;

// o teclado do celular costuma começar com maiúscula: "Baku" e "baku" são o mesmo usuário
export function normalizarUsuario(texto: string) {
  return texto.trim().toLowerCase();
}

/** Devolve o que está errado no nome de usuário (já normalizado), ou `null` se ele serve. */
export function problemaNoUsuario(usuario: string): string | null {
  if (!usuario) return "Escolha um nome de usuário";
  if (usuario.includes("@")) return "O usuário não é um e-mail: use só um nome, como baku";
  if (usuario.length < USUARIO_MIN) return `O usuário precisa ter pelo menos ${USUARIO_MIN} caracteres`;
  if (usuario.length > USUARIO_MAX) return `O usuário pode ter no máximo ${USUARIO_MAX} caracteres`;
  if (!FORMATO.test(usuario)) return "Usuário inválido: tire espaços, acentos e símbolos (ponto, hífen e _ só no meio)";
  return null;
}

export function emailDoUsuario(usuario: string) {
  return `${usuario}@${DOMINIO_DO_USUARIO}`;
}

/** O nome de usuário por trás de um e-mail interno; `null` numa conta antiga, que entra com o e-mail dela. */
export function usuarioDoEmail(email: string) {
  const final = `@${DOMINIO_DO_USUARIO}`;
  return email.endsWith(final) ? email.slice(0, -final.length) : null;
}

/**
 * O e-mail que o Auth espera para o que foi digitado em "Usuário" na tela de entrar.
 * As contas criadas antes do login por usuário continuam entrando com o e-mail delas: quem digita um "@" é tratado
 * como e-mail. Devolve `null` quando o texto não é um usuário nem um e-mail possível.
 */
export function emailParaEntrar(digitado: string): string | null {
  const texto = normalizarUsuario(digitado);
  if (texto.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto) ? texto : null;
  return problemaNoUsuario(texto) ? null : emailDoUsuario(texto);
}
