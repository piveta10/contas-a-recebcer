import type { Usuario } from "@/lib/auth";
import { listarPedidosFabrica } from "@/lib/consultas";
import { dataBR, reais } from "@/lib/format";
import { PdfBotoes } from "./PdfBotoes";

/** Relatório › Fábrica (só admin): filtro por data do pedido, total e PDF. */
export async function RelatorioFabrica({ usuario, de, ate, chips }: { usuario: Usuario; de?: string; ate?: string; chips: React.ReactNode }) {
  const { lista, valor, comissao } = await listarPedidosFabrica({ de, ate });
  const periodo = de || ate ? `Pedidos ${de ? "de " + dataBR(de) : ""} ${ate ? "até " + dataBR(ate) : ""}`.replace(/\s+/g, " ").trim() : "Todas as datas";
  const qtd = `${lista.length} pedido${lista.length === 1 ? "" : "s"}`;

  return (
    <>
      <div className="conteudo">
        {chips}
        <form style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input type="hidden" name="status" value="fabrica" />
          <div className="linha">
            <div className="campo"><label htmlFor="de" className="dica">Pedido de</label><input id="de" name="de" type="date" defaultValue={de} className="input peq" /></div>
            <div className="campo"><label htmlFor="ate" className="dica">até</label><input id="ate" name="ate" type="date" defaultValue={ate} className="input peq" /></div>
          </div>
          <button type="submit" className="btn sec peq">Pesquisar</button>
        </form>
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="tabela">
            <thead><tr><th>Data</th><th className="num">Valor</th><th className="num">Comissão</th></tr></thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id}>
                  <td>{dataBR(p.data)}</td>
                  <td className="num">{reais(p.valorCentavos)}</td>
                  <td className="num">{reais(p.comissaoCentavos)}</td>
                </tr>
              ))}
              {lista.length === 0 && <tr><td colSpan={3} className="vazio">Nada encontrado.</td></tr>}
            </tbody>
            <tfoot>
              <tr><td>Total ({qtd})</td><td className="num">{reais(valor)}</td><td className="num">{reais(comissao)}</td></tr>
            </tfoot>
          </table>
        </div>
      </div>
      <footer className="rodape">
        <PdfBotoes
          titulo="Relatório de pedidos da fábrica"
          filtros={periodo}
          emitidoPor={usuario.nome}
          cabecalho={["Data", "Valor", "Comissão"]}
          direita={[1, 2]}
          linhas={lista.map((p) => [dataBR(p.data), reais(p.valorCentavos), reais(p.comissaoCentavos)])}
          rodape={[`Total (${qtd})`, reais(valor), reais(comissao)]}
          prefixoArquivo="pedidos-fabrica"
        />
      </footer>
    </>
  );
}
