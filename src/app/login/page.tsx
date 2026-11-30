import { redirect } from "next/navigation";
import { entrar } from "@/lib/actions";
import { usuarioAtual } from "@/lib/auth";
import { BotaoEnviar, FormAcao } from "@/components/FormAcao";

export const metadata = { title: "Entrar – Fiado" };

export default async function LoginPage() {
  if (await usuarioAtual()) redirect("/");
  return (
    <main className="tela" style={{ justifyContent: "center", padding: "32px 24px", gap: 28 }}>
      <div style={{ textAlign: "center" }}>
        <img src="/icon.svg" alt="" width={64} height={64} style={{ borderRadius: 16 }} />
        <h1 style={{ margin: "10px 0 0", fontSize: 24 }}>Fiado</h1>
        <div className="dica" style={{ fontSize: 14 }}>Contas a receber</div>
      </div>
      <FormAcao acao={entrar} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="campo">
          <label htmlFor="login">Usuário</label>
          <input id="login" name="login" className="input" autoComplete="username" autoCapitalize="none" required />
        </div>
        <div className="campo">
          <label htmlFor="senha">Senha</label>
          <input id="senha" name="senha" type="password" className="input" autoComplete="current-password" required />
        </div>
        <BotaoEnviar className="btn largo">Entrar</BotaoEnviar>
      </FormAcao>
      <p className="dica" style={{ textAlign: "center" }}>Usuários são criados pelo admin.</p>
    </main>
  );
}
