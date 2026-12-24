import "server-only";
import { createClient } from "@supabase/supabase-js";

// Cliente com a secret key do Supabase: ignora o RLS, então só existe no servidor e só serve para o mestre
// criar o acesso de um jogador e redefinir a senha dele (app/actions.ts). Tudo o mais continua pelo cliente da
// sessão, com as regras do banco.
// Devolve null quando a variável SUPABASE_SECRET_KEY não está configurada.
export function criarClienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !chave) return null;
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
