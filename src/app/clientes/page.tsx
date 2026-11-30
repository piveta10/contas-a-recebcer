import { alternarCliente, cadastrarCliente, renomearCliente } from "@/lib/actions";
import { exigirUsuario } from "@/lib/auth";
import { listarClientes } from "@/lib/consultas";
import { Topo } from "@/components/Topo";
import { BotaoEnviar, FormAcao } from "@/components/FormAcao";

export const dynamic = "force-dynamic";

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await exigirUsuario();
  const admin = u.papel === "admin";
  const { q = "" } = await searchParams;
  const todos = await listarClientes(admin);
  const lista = q ? todos.filter((c) => c.nome.toLowerCase().includes(q.toLowerCase())) : todos;

  return (
    <main className="tela">
      <Topo titulo="Clientes" usuario={u} voltar="/" />
      <div className="conteudo">
        <FormAcao acao={cadastrarCliente} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="novo" className="rotulo">Novo cliente (só o nome)</label>
          <div className="linha">
            <input id="novo" name="nome" className="input" placeholder="Nome do cliente" required minLength={2} style={{ flex: 3 }} />
            <BotaoEnviar className="btn" style={{ flex: 1 }}>Salvar</BotaoEnviar>
          </div>
        </FormAcao>

        <form>
          <input name="q" defaultValue={q} className="input" placeholder="Buscar cliente" aria-label="Buscar cliente" type="search" />
        </form>

        <div className="card" style={{ padding: 0 }}>
          {lista.length === 0 && <div className="vazio">Nenhum cliente.</div>}
          {lista.map((c) => (
            <div key={c.id} style={{ padding: "10px 14px", borderBottom: "1px solid #f4f4f5", opacity: c.ativo ? 1 : 0.5 }}>
              {admin ? (
                <details>
                  <summary style={{ cursor: "pointer", padding: "4px 0" }}>{c.nome}{!c.ativo && " (inativo)"}</summary>
                  <FormAcao acao={renomearCliente} className="linha" style={{ marginTop: 8 }}>
                    <input type="hidden" name="id" value={c.id} />
                    <input name="nome" defaultValue={c.nome} className="input peq" aria-label="Nome" style={{ flex: 3 }} />
                    <BotaoEnviar className="btn peq">Salvar</BotaoEnviar>
                  </FormAcao>
                  <form action={alternarCliente} style={{ marginTop: 8 }}>
                    <input type="hidden" name="id" value={c.id} />
                    <BotaoEnviar className="btn sec peq">{c.ativo ? "Desativar (some das listas)" : "Reativar"}</BotaoEnviar>
                  </form>
                </details>
              ) : (
                <div style={{ padding: "4px 0" }}>{c.nome}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
