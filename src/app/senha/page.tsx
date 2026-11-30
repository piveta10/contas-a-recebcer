import Link from "next/link";
import { trocarSenha } from "@/lib/actions";
import { exigirUsuario } from "@/lib/auth";
import { BotaoEnviar, FormAcao } from "@/components/FormAcao";
import { IcVoltar } from "@/components/Icones";

export default async function SenhaPage() {
  const u = await exigirUsuario({ permitirTrocaPendente: true });
  return (
    <main className="tela">
      <header className="topo">
        {u.trocarSenha ? <span style={{ width: 8 }} /> : (
          <Link href="/" className="icone-btn" aria-label="Voltar"><IcVoltar /></Link>
        )}
        <h1>Trocar senha</h1>
      </header>
      <div className="conteudo">
        {u.trocarSenha && (
          <div className="aviso">Primeiro acesso: crie uma senha só sua para continuar.</div>
        )}
        <FormAcao acao={trocarSenha} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="campo">
            <label htmlFor="nova">Nova senha</label>
            <input id="nova" name="nova" type="password" className="input" autoComplete="new-password" minLength={6} required />
          </div>
          <div className="campo">
            <label htmlFor="confirma">Repita a nova senha</label>
            <input id="confirma" name="confirma" type="password" className="input" autoComplete="new-password" minLength={6} required />
          </div>
          <BotaoEnviar className="btn largo">Salvar senha</BotaoEnviar>
        </FormAcao>
      </div>
    </main>
  );
}
