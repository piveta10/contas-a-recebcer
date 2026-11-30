import { alternarUsuario, criarUsuario, resetarSenha } from "@/lib/actions";
import { exigirAdmin } from "@/lib/auth";
import { listarUsuarios } from "@/lib/consultas";
import { Topo } from "@/components/Topo";
import { BotaoEnviar, FormAcao } from "@/components/FormAcao";

export const dynamic = "force-dynamic";

export default async function Usuarios() {
  const u = await exigirAdmin();
  const lista = await listarUsuarios();

  return (
    <main className="tela">
      <Topo titulo="Usuários" usuario={u} voltar="/" />
      <div className="conteudo">
        <FormAcao acao={criarUsuario} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span className="rotulo">Novo usuário</span>
          <input name="nome" className="input peq" placeholder="Nome (ex.: Maria)" aria-label="Nome" required />
          <div className="linha">
            <input name="login" className="input peq" placeholder="Usuário (ex.: maria)" aria-label="Usuário" autoCapitalize="none" required />
            <input name="senha" className="input peq" placeholder="Senha inicial" aria-label="Senha inicial" required minLength={6} />
          </div>
          <div className="linha">
            <select name="papel" className="input peq" aria-label="Tipo de acesso" defaultValue="operador">
              <option value="operador">Operador</option>
              <option value="admin">Admin</option>
            </select>
            <BotaoEnviar className="btn peq">Criar</BotaoEnviar>
          </div>
        </FormAcao>

        <div className="card" style={{ padding: 0 }}>
          {lista.map((x) => (
            <details key={x.id} style={{ padding: "10px 14px", borderBottom: "1px solid #f4f4f5", opacity: x.ativo ? 1 : 0.5 }}>
              <summary style={{ cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span><b>{x.nome}</b> <span className="dica">@{x.login}</span>{!x.ativo && " (inativo)"}</span>
                <span className={`etiqueta ${x.papel === "admin" ? "edicao" : "baixa"}`} style={{ marginTop: 0 }}>{x.papel}</span>
              </summary>
              <FormAcao acao={resetarSenha} className="linha" style={{ marginTop: 10 }}>
                <input type="hidden" name="id" value={x.id} />
                <input name="senha" className="input peq" placeholder="Nova senha" aria-label="Nova senha" minLength={6} required style={{ flex: 2 }} />
                <BotaoEnviar className="btn sec peq">Redefinir</BotaoEnviar>
              </FormAcao>
              {x.id !== u.id && (
                <form action={alternarUsuario} style={{ marginTop: 8 }}>
                  <input type="hidden" name="id" value={x.id} />
                  <BotaoEnviar className="btn sec peq">{x.ativo ? "Desativar acesso" : "Reativar acesso"}</BotaoEnviar>
                </form>
              )}
            </details>
          ))}
        </div>
      </div>
    </main>
  );
}
