import Link from "next/link";
import { cadastrar } from "@/app/actions";
import { Campo } from "@/components/Campo";
import { Formulario } from "@/components/Formulario";
import { Moldura } from "@/components/Moldura";
import { DICA_DO_USUARIO, USUARIO_MAX, USUARIO_MIN } from "@/lib/usuario";

// Só o mestre cria a própria conta aqui. O acesso do jogador quem cria é o mestre, na Mesa (Novo jogador).
export default function CadastroPage() {
  return (
    <Moldura titulo="Conta de mestre">
      <p className="mb-5 text-center text-base text-muted-foreground">
        Esta conta é para quem vai mestrar. Se você vai jogar, o mestre cria o seu acesso e passa o usuário e a
        senha.
      </p>
      <Formulario acao={cadastrar} botao="Criar conta de mestre">
        <Campo rotulo="Seu nome" name="nome" autoComplete="nickname" required />
        <Campo
          rotulo="Usuário"
          name="usuario"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={USUARIO_MIN}
          maxLength={USUARIO_MAX}
          aria-describedby="usuario_dica"
          required
        />
        <p id="usuario_dica" className="-mt-2 text-sm text-muted-foreground">
          É com ele que você entra. {DICA_DO_USUARIO}
        </p>
        <Campo
          rotulo="Senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          minLength={6}
          required
        />
      </Formulario>
      <p className="mt-6 text-center text-base text-muted-foreground">
        Já tem conta?{" "}
        <Link href="/entrar" className="inline-block py-2 text-ouro underline-offset-4 hover:underline">
          Entrar
        </Link>
      </p>
    </Moldura>
  );
}
