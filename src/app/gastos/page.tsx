import Link from "next/link";
import { exigirAdmin } from "@/lib/auth";
import { listarGastosLoja } from "@/lib/consultas";
import { hoje, MESES, nomeGasto, reais, somarMes } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { ItemGasto } from "@/components/ItemGasto";
import { IcAvancar, IcMais, IcVoltar } from "@/components/Icones";

export const dynamic = "force-dynamic";

export default async function Gastos({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const u = await exigirAdmin(); // operador volta para o início
  const sp = await searchParams;
  const atual = hoje().slice(0, 7);
  const mes = sp.mes && /^20\d{2}-(0[1-9]|1[0-2])$/.test(sp.mes) && sp.mes <= atual ? sp.mes : atual;
  const { lista, salario, outros } = await listarGastosLoja({ de: `${mes}-01`, antesDe: `${somarMes(mes, 1)}-01` });
  const nSalario = lista.filter((g) => g.tipo === "salario").length;

  return (
    <main className="tela">
      <Topo titulo="Gastos" usuario={u} voltar="/" />
      <div className="conteudo">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Link href={`/gastos?mes=${somarMes(mes, -1)}`} className="icone-btn" aria-label="Mês anterior"><IcVoltar /></Link>
          <b>{MESES[Number(mes.slice(5)) - 1]}/{mes.slice(0, 4)}</b>
          {mes < atual
            ? <Link href={`/gastos?mes=${somarMes(mes, 1)}`} className="icone-btn" aria-label="Próximo mês"><IcAvancar /></Link>
            : <span style={{ width: 44 }} />}
        </div>

        <div className="resumo" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#d4d4d8" }}>Salário do motorista ({nSalario})</span><b>{reais(salario)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#d4d4d8" }}>Outros gastos ({lista.length - nSalario})</span><b>{reais(outros)}</b></div>
          <div style={{ height: 1, background: "#3f3f46" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ color: "#fde68a" }}>Total do mês</span>
            <span style={{ fontSize: 26, fontWeight: 700, color: "#fde68a" }}>{reais(salario + outros)}</span>
          </div>
        </div>

        {lista.length === 0 && <div className="vazio">Nenhum gasto lançado neste mês.</div>}
        {lista.map((g) => <ItemGasto key={g.id} id={g.id} nome={nomeGasto(g)} data={g.data} valorCentavos={g.valorCentavos} />)}
      </div>

      <footer className="rodape">
        <Link href="/gastos/novo" className="btn largo"><IcMais size={20} /> Lançar gasto</Link>
      </footer>
    </main>
  );
}
