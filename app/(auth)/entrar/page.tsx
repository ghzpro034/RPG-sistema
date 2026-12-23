import Link from "next/link";
import { entrar } from "@/app/actions";
import { Campo } from "@/components/Campo";
import { Formulario } from "@/components/Formulario";
import { Moldura } from "@/components/Moldura";

export default function EntrarPage() {
  return (
    <Moldura titulo="Entrar">
      <Formulario acao={entrar} botao="Entrar">
        <Campo
          rotulo="Usuário"
          name="usuario"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
      </Formulario>
      <p className="mt-6 text-center text-base text-muted-foreground">
        Vai jogar? Use o usuário e a senha que o mestre passou.
      </p>
      <p className="text-center text-sm text-muted-foreground">
        Conta antiga, criada com e-mail? Digite o e-mail no lugar do usuário.
      </p>
      <p className="text-center text-base text-muted-foreground">
        Vai mestrar?{" "}
        <Link href="/cadastro" className="inline-block py-2 text-ouro underline-offset-4 hover:underline">
          Criar conta de mestre
        </Link>
      </p>
    </Moldura>
  );
}
