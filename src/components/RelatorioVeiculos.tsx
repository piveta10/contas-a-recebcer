import type { ReactNode } from "react";
import type { Usuario } from "@/lib/auth";
import { listarGastos } from "@/lib/veiculos";
import { dataBR, kmBR, litrosBR, reais } from "@/lib/format";
import { PdfBotoes } from "./PdfBotoes";

type Props = { usuario: Usuario; de?: string; ate?: string; chips: ReactNode };

const periodo = (de?: string, ate?: string) =>
  de || ate ? `${de ? "De " + dataBR(de) : ""} ${ate ? "até " + dataBR(ate) : ""}`.trim() : "Todas as datas";
const azul = { background: "var(--azul-claro)", color: "#1e3a8a", fontWeight: 700 };

function Filtro({ status, de, ate, children }: { status: string; de?: string; ate?: string; children?: ReactNode }) {
  return (
    <form style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <input type="hidden" name="status" value={status} />
      {children}
      <div className="linha">
        <div className="campo"><label htmlFor="de" className="dica">De</label><input id="de" name="de" type="date" defaultValue={de} className="input peq" /></div>
        <div className="campo"><label htmlFor="ate" className="dica">até</label><input id="ate" name="ate" type="date" defaultValue={ate} className="input peq" /></div>
      </div>
      <button type="submit" className="btn sec peq">Pesquisar</button>
    </form>
  );
}

/** Relatório › Combustível (só admin): abastecimentos separados por veículo, com total de cada um. */
export async function RelatorioCombustivel({ usuario, de, ate, chips }: Props) {
  const lista = await listarGastos("abastecimento", { de, ate });
  const soma = (l: typeof lista) => ({
    valor: l.reduce((s, g) => s + g.valorCentavos, 0),
    litros: l.reduce((s, g) => s + Number(g.litros), 0),
  });
  const grupos = new Map<number, typeof lista>();
  for (const g of lista) grupos.set(g.veiculoId, [...(grupos.get(g.veiculoId) ?? []), g]);
  const veiculos = [...grupos.values()]
    .map((l) => ({ nome: `${l[0].veiculo} · ${l[0].placa}`, lista: l, ...soma(l) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const total = soma(lista);
  const qtd = `${lista.length} abastecimento${lista.length === 1 ? "" : "s"}`;

  return (
    <>
      <div className="conteudo">
        {chips}
        <Filtro status="combustivel" de={de} ate={ate} />
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="tabela">
            <thead><tr><th>Dia</th><th className="num">Km</th><th className="num">Litros</th><th className="num">Valor</th></tr></thead>
            {veiculos.map((v) => (
              <tbody key={v.nome}>
                <tr><td colSpan={2} style={azul}>{v.nome}</td><td className="num" style={azul}>{litrosBR(v.litros)}</td><td className="num" style={azul}>{reais(v.valor)}</td></tr>
                {v.lista.map((g) => (
                  <tr key={g.id}><td>{dataBR(g.data)}</td><td className="num">{kmBR(g.km ?? 0)}</td><td className="num">{litrosBR(g.litros)}</td><td className="num">{reais(g.valorCentavos)}</td></tr>
                ))}
              </tbody>
            ))}
            {lista.length === 0 && <tbody><tr><td colSpan={4} className="vazio">Nenhum abastecimento encontrado.</td></tr></tbody>}
            <tfoot><tr><td colSpan={2}>Total ({qtd})</td><td className="num">{litrosBR(total.litros)}</td><td className="num">{reais(total.valor)}</td></tr></tfoot>
          </table>
        </div>
        <p className="dica" style={{ textAlign: "center" }}>Só dias já finalizados, como no Lucro.</p>
      </div>
      <footer className="rodape">
        <PdfBotoes
          titulo="Relatório de combustível"
          filtros={periodo(de, ate)}
          emitidoPor={usuario.nome}
          cabecalho={["Veículo", "Dia", "Km", "Litros", "Valor"]}
          direita={[2, 3, 4]}
          linhas={veiculos.flatMap((v) => [
            ...v.lista.map((g) => [v.nome, dataBR(g.data), kmBR(g.km ?? 0), litrosBR(g.litros), reais(g.valorCentavos)]),
            [`TOTAL ${v.nome}`, "", "", litrosBR(v.litros), reais(v.valor)],
          ])}
          rodape={["TOTAL GERAL", qtd, "", litrosBR(total.litros), reais(total.valor)]}
          prefixoArquivo="combustivel"
        />
      </footer>
    </>
  );
}

/** Relatório › Custo extra (só admin): todos os custos, com busca por palavra. */
export async function RelatorioExtra({ usuario, de, ate, busca, chips }: Props & { busca: string }) {
  const lista = await listarGastos("extra", { de, ate, busca });
  const total = lista.reduce((s, g) => s + g.valorCentavos, 0);
  const qtd = `${lista.length} custo${lista.length === 1 ? "" : "s"}`;
  return (
    <>
      <div className="conteudo">
        {chips}
        <Filtro status="extra" de={de} ate={ate}>
          <input name="busca" type="search" defaultValue={busca} className="input" maxLength={100} placeholder="Pesquisar (ex.: pneu, óleo)" aria-label="Pesquisar custo" />
        </Filtro>
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="tabela">
            <thead><tr><th>Dia</th><th>O que foi</th><th className="num">Valor</th></tr></thead>
            <tbody>
              {lista.map((g) => (
                <tr key={g.id}>
                  <td>{dataBR(g.data)}</td>
                  <td style={{ overflowWrap: "anywhere" }}><b>{g.descricao}</b><div className="dica">{g.veiculo} · {g.pessoa}</div></td>
                  <td className="num">{reais(g.valorCentavos)}</td>
                </tr>
              ))}
              {lista.length === 0 && <tr><td colSpan={3} className="vazio">Nenhum custo encontrado.</td></tr>}
            </tbody>
            <tfoot><tr><td colSpan={2}>Total ({qtd})</td><td className="num">{reais(total)}</td></tr></tfoot>
          </table>
        </div>
        <p className="dica" style={{ textAlign: "center" }}>Só dias já finalizados, como no Lucro.</p>
      </div>
      <footer className="rodape">
        <PdfBotoes
          titulo="Relatório de custo extra"
          filtros={[periodo(de, ate), busca && `Pesquisa: "${busca}"`].filter(Boolean).join(" · ")}
          emitidoPor={usuario.nome}
          cabecalho={["Dia", "O que foi", "Veículo", "Lançado por", "Valor"]}
          direita={[4]}
          linhas={lista.map((g) => [dataBR(g.data), g.descricao ?? "", `${g.veiculo} · ${g.placa}`, g.pessoa, reais(g.valorCentavos)])}
          rodape={["Total", qtd, "", "", reais(total)]}
          prefixoArquivo="custo-extra"
        />
      </footer>
    </>
  );
}
