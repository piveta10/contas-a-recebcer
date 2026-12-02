import Link from "next/link";
import { alternarTinta, salvarTinta } from "@/lib/actions";
import { exigirAdmin } from "@/lib/auth";
import { listarTintas } from "@/lib/consultas";
import { centavosParaTexto, porcento, reais } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { BotaoEnviar, FormAcao } from "@/components/FormAcao";
import { CamposPreco } from "@/components/CamposPreco";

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
          <div style={{ display: "grid", gridTemplateColumns: "96px minmax(0,1fr)", gap: 6 }}>
            <input name="codigo" className="input peq" placeholder="Código" aria-label="Código" defaultValue={ed?.codigo} required />
            <input name="nome" className="input peq" placeholder="Nome da tinta" aria-label="Nome da tinta" defaultValue={ed?.nome} required />
          </div>
          <CamposPreco
            valorInicial={ed ? centavosParaTexto(ed.valorCentavos) : ""}
            custoInicial={ed?.custoCentavos != null ? centavosParaTexto(ed.custoCentavos) : ""}
          />
          <div className="linha">
            {ed && <Link href="/tintas" className="btn sec peq">Cancelar</Link>}
            <BotaoEnviar className="btn peq">Salvar tinta</BotaoEnviar>
          </div>
          {ed && <p className="dica" style={{ margin: 0 }}>Mudar preço ou custo não altera pedidos já lançados.</p>}
        </FormAcao>
        {ed && (
          <form action={alternarTinta}>
            <input type="hidden" name="id" value={ed.id} />
            <BotaoEnviar className="btn sec peq" style={{ width: "100%" }}>
              {ed.ativa ? "Desativar esta tinta (some dos pedidos novos)" : "Reativar esta tinta"}
            </BotaoEnviar>
          </form>
        )}

        <form>
          <input name="q" defaultValue={q} type="search" className="input" placeholder="Buscar por código ou nome" aria-label="Buscar tinta" />
        </form>

        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="tabela">
            <thead><tr><th>Código</th><th>Tinta</th><th className="num">Venda</th><th className="num" style={{ color: "#93370d" }}>Custo</th></tr></thead>
            <tbody>
              {lista.map((t) => (
                <tr key={t.id} style={{ opacity: t.ativa ? 1 : 0.5 }}>
                  <td><b>{t.codigo}</b></td>
                  <td>
                    <Link href={`/tintas?editar=${t.id}`} style={{ color: "inherit" }}>{t.nome}</Link>
                    {!t.ativa && <span className="dica"> (inativa)</span>}
                    {t.custoCentavos != null && t.valorCentavos > 0 && (
                      <div className="dica" style={{ color: "var(--verde)" }}>
                        lucro {reais(t.valorCentavos - t.custoCentavos)} · {porcento((t.valorCentavos - t.custoCentavos) / t.valorCentavos)}
                      </div>
                    )}
                  </td>
                  <td className="num">{reais(t.valorCentavos)}</td>
                  <td className="num" style={{ color: t.custoCentavos == null ? "var(--vermelho)" : "#93370d" }}>
                    {t.custoCentavos == null ? "—" : reais(t.custoCentavos)}
                  </td>
                </tr>
              ))}
              {lista.length === 0 && <tr><td colSpan={4} className="vazio">Nenhuma tinta.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="dica">Toque no nome para editar, colocar o custo ou desativar. — = sem custo (fica fora do lucro). O custo só aparece para o admin.</p>
      </div>
    </main>
  );
}
