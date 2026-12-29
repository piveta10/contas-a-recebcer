import Link from "next/link";
import { exigirAdmin } from "@/lib/auth";
import { calcularLucro, type BaseLucro } from "@/lib/consultas";
import { dataBR, hoje, MESES, porcento, reais } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { PdfBotoes } from "@/components/PdfBotoes";

export const dynamic = "force-dynamic";

const dataValida = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);

export default async function Lucro({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; base?: string; de?: string; ate?: string }>;
}) {
  const u = await exigirAdmin(); // operador volta para o início
  const sp = await searchParams;
  const h = hoje();
  const periodo = sp.periodo === "hoje" || sp.periodo === "outro" ? sp.periodo : "mes";
  const base: BaseLucro = sp.base === "recebido" ? "recebido" : "vendido";

  let de = h.slice(0, 8) + "01";
  let ate = h;
  if (periodo === "hoje") de = h;
  if (periodo === "outro") {
    de = dataValida(sp.de) ?? de;
    ate = dataValida(sp.ate) ?? ate;
    if (de > ate) [de, ate] = [ate, de];
  }

  const r = await calcularLucro(base, de, ate);
  const margem = r.vendas > 0 ? r.lucro / r.vendas : 0;
  const partes = ([
    ["Veículos", r.partes.veiculos],
    ["Salário do motorista", r.partes.salario],
    ["Outros gastos", r.partes.outros],
  ] as [string, number][]).filter(([, valor]) => valor > 0);
  const rotuloPeriodo =
    periodo === "hoje" ? `Hoje, ${dataBR(h)}`
    : periodo === "mes" ? `${MESES[Number(h.slice(5, 7)) - 1]}/${h.slice(0, 4)}`
    : `${dataBR(de)} a ${dataBR(ate)}`;

  const link = (mudar: Record<string, string>) => {
    const p = new URLSearchParams({ periodo, base, ...(periodo === "outro" ? { de, ate } : {}), ...mudar });
    return `/lucro?${p}`;
  };

  return (
    <main className="tela">
      <Topo titulo="Lucro" usuario={u} voltar="/" />
      <div className="conteudo">
        <div className="chips">
          <Link className={`chip${periodo === "hoje" ? " ativo" : ""}`} href={link({ periodo: "hoje" })}>Hoje</Link>
          <Link className={`chip${periodo === "mes" ? " ativo" : ""}`} href={link({ periodo: "mes" })}>Este mês</Link>
          <Link className={`chip${periodo === "outro" ? " ativo" : ""}`} href={link({ periodo: "outro", de, ate })}>Período</Link>
        </div>
        {periodo === "outro" && (
          <form className="linha" style={{ alignItems: "flex-end" }}>
            <input type="hidden" name="periodo" value="outro" />
            <input type="hidden" name="base" value={base} />
            <div className="campo"><label htmlFor="de" className="dica">De</label><input id="de" name="de" type="date" className="input peq" defaultValue={de} /></div>
            <div className="campo"><label htmlFor="ate" className="dica">Até</label><input id="ate" name="ate" type="date" className="input peq" defaultValue={ate} /></div>
            <button type="submit" className="btn sec peq" style={{ flex: "0 0 auto" }}>Ver</button>
          </form>
        )}
        <div className="chips">
          <Link className={`chip${base === "vendido" ? " ativo" : ""}`} href={link({ base: "vendido" })}>Vendido (pedidos)</Link>
          <Link className={`chip${base === "recebido" ? " ativo" : ""}`} href={link({ base: "recebido" })}>Recebido (pagos)</Link>
        </div>

        <div className="resumo" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          <small>{rotuloPeriodo} · {r.pedidos} pedido{r.pedidos === 1 ? "" : "s"}</small>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#d4d4d8" }}>Vendas</span><b>{reais(r.vendas)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#d4d4d8" }}>Custo</span><b>− {reais(r.custo)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between", color: "#fde68a" }}><span>Comissão do vendedor</span><b>− {reais(r.comissao)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between", color: "#fde68a" }}><span>Custo operacional</span><b>− {reais(r.operacional)}</b></div>
          {partes.map(([nome, valor]) => (
            <div key={nome} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#d4d4d8", paddingLeft: 14 }}><span>{nome}</span><span>{reais(valor)}</span></div>
          ))}
          <div style={{ height: 1, background: "#3f3f46" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ color: "#86efac" }}>Lucro</span>
            <span style={{ fontSize: 26, fontWeight: 700, color: r.lucro < 0 ? "#fca5a5" : "#86efac" }}>{reais(r.lucro)}</span>
          </div>
          <div style={{ textAlign: "right", fontSize: 12, color: "#d4d4d8" }}>Margem de {porcento(margem)}</div>
        </div>

        {r.semCustoItens > 0 && (
          <div className="aviso">
            {r.semCustoItens} ite{r.semCustoItens === 1 ? "m vendido" : "ns vendidos"} <b>sem custo</b> ({reais(r.semCustoValor)}) ficaram fora do cálculo.
            Cadastre o custo em Menu › Tintas para os próximos pedidos.
          </div>
        )}

        <div className="grupo">LUCRO POR TINTA (antes da comissão e do custo operacional)</div>
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="tabela">
            <thead><tr><th>Tinta</th><th className="num">Qtd</th><th className="num">Lucro</th></tr></thead>
            <tbody>
              {r.porTinta.map((t) => (
                <tr key={t.codigo}>
                  <td><b>{t.codigo}</b> <span className="dica">{t.nome}</span></td>
                  <td className="num">{t.qtd.toLocaleString("pt-BR")}</td>
                  <td className="num" style={{ color: t.lucro < 0 ? "var(--vermelho)" : "var(--verde)", fontWeight: 600 }}>{reais(t.lucro)}</td>
                </tr>
              ))}
              {r.porTinta.length === 0 && <tr><td colSpan={3} className="vazio">Nada no período.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <footer className="rodape">
        <PdfBotoes
          titulo={`Lucro – ${rotuloPeriodo}`}
          filtros={`${base === "vendido" ? "Vendido (pedidos lançados)" : "Recebido (pagamentos no período)"} · Vendas ${reais(r.vendas)} · Custo ${reais(r.custo)} · Comissão do vendedor ${reais(r.comissao)} · Custo operacional ${reais(r.operacional)} · Margem ${porcento(margem)}${r.semCustoItens ? ` · ${r.semCustoItens} item(ns) sem custo fora do cálculo` : ""}`}
          cabecalho={["Código", "Tinta", "Qtd", "Lucro"]}
          direita={[2, 3]}
          linhas={r.porTinta.map((t) => [t.codigo, t.nome, t.qtd.toLocaleString("pt-BR"), reais(t.lucro)])}
          rodape={[
            ["", "Lucro das tintas", "", reais(r.vendas - r.custo)],
            ["", "Comissão do vendedor", "", `- ${reais(r.comissao)}`],
            ["", "Custo operacional", "", `- ${reais(r.operacional)}`],
            ...partes.map(([nome, valor]) => ["", `   ${nome}: ${reais(valor)}`, "", ""]),
            ["", "LUCRO TOTAL", "", reais(r.lucro)],
          ]}
          emitidoPor={u.nome}
          prefixoArquivo="lucro"
        />
      </footer>
    </main>
  );
}
