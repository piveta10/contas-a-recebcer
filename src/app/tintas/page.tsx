import Link from "next/link";
import { alternarTinta, salvarTinta } from "@/lib/actions";
import { exigirAdmin } from "@/lib/auth";
import { listarTintas } from "@/lib/consultas";
import { centavosParaTexto, reais } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { BotaoEnviar, FormAcao } from "@/components/FormAcao";

export const dynamic = "force-dynamic";

export default async function Tintas({ searchParams }: { searchParams: Promise<{ q?: string; editar?: string }> }) {
  const u = await exigirAdmin();
  const { q = "", editar } = await searchParams;
  const todas = await listarTintas(true);
  const termo = q.toLowerCase();
  const lista = termo ? todas.filter((t) => t.codigo.toLowerCase().includes(termo) || t.nome.toLowerCase().includes(termo)) : todas;
  const ed = editar ? todas.find((t) => t.id === Number(editar)) : undefined;

  return (
    <main className="tela">
      <Topo titulo="Tintas" usuario={u} voltar="/" />
      <div className="conteudo">
        <FormAcao key={ed?.id ?? "nova"} acao={salvarTinta} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span className="rotulo">{ed ? `Editar tinta ${ed.codigo}` : "Nova tinta"}</span>
          <input type="hidden" name="id" value={ed?.id ?? ""} />
          <div style={{ display: "grid", gridTemplateColumns: "80px minmax(0,1fr) 96px", gap: 6 }}>
            <input name="codigo" className="input peq" placeholder="Código" aria-label="Código" defaultValue={ed?.codigo} required />
            <input name="nome" className="input peq" placeholder="Nome da tinta" aria-label="Nome da tinta" defaultValue={ed?.nome} required />
            <input name="valor" className="input peq" placeholder="0,00" aria-label="Valor" inputMode="decimal" style={{ textAlign: "right" }} defaultValue={ed ? centavosParaTexto(ed.valorCentavos) : ""} required />
          </div>
          <div className="linha">
            {ed && <Link href="/tintas" className="btn sec peq">Cancelar</Link>}
            <BotaoEnviar className="btn peq">Salvar tinta</BotaoEnviar>
          </div>
          {ed && <p className="dica" style={{ margin: 0 }}>Mudar o preço não altera contas já lançadas.</p>}
        </FormAcao>

        <form>
          <input name="q" defaultValue={q} type="search" className="input" placeholder="Buscar por código ou nome" aria-label="Buscar tinta" />
        </form>

        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="tabela">
            <thead><tr><th>Código</th><th>Tinta</th><th className="num">Valor</th><th /></tr></thead>
            <tbody>
              {lista.map((t) => (
                <tr key={t.id} style={{ opacity: t.ativa ? 1 : 0.5 }}>
                  <td><b>{t.codigo}</b></td>
                  <td>
                    <Link href={`/tintas?editar=${t.id}`} style={{ color: "inherit" }}>{t.nome}</Link>
                    {!t.ativa && <span className="dica"> (inativa)</span>}
                  </td>
                  <td className="num">{reais(t.valorCentavos)}</td>
                  <td>
                    <form action={alternarTinta}>
                      <input type="hidden" name="id" value={t.id} />
                      <BotaoEnviar className="btn sec peq" style={{ height: 32, padding: "0 10px", fontSize: 12 }}>{t.ativa ? "Desativar" : "Ativar"}</BotaoEnviar>
                    </form>
                  </td>
                </tr>
              ))}
              {lista.length === 0 && <tr><td colSpan={4} className="vazio">Nenhuma tinta.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="dica">Toque no nome para editar. Tinta desativada não aparece em contas novas.</p>
      </div>
    </main>
  );
}
