import Link from "next/link";
import { exigirAdmin } from "@/lib/auth";
import { listarPedidosFabrica } from "@/lib/consultas";
import { hoje, MESES, porcento, reais } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { ItemFabrica } from "@/components/ItemFabrica";
import { IcAvancar, IcMais, IcVoltar } from "@/components/Icones";

export const dynamic = "force-dynamic";

/** "2026-12" + 1 -> "2027-01" */
function somarMes(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export default async function PedidosFabrica({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const u = await exigirAdmin(); // operador volta para o início
  const sp = await searchParams;
  const atual = hoje().slice(0, 7);
  const mes = sp.mes && /^20\d{2}-(0[1-9]|1[0-2])$/.test(sp.mes) && sp.mes <= atual ? sp.mes : atual;
  const { lista, valor, comissao } = await listarPedidosFabrica({ de: `${mes}-01`, antesDe: `${somarMes(mes, 1)}-01` });

  return (
    <main className="tela">
      <Topo titulo="Pedidos da fábrica" usuario={u} voltar="/" />
      <div className="conteudo">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Link href={`/fabrica?mes=${somarMes(mes, -1)}`} className="icone-btn" aria-label="Mês anterior"><IcVoltar /></Link>
          <b>{MESES[Number(mes.slice(5)) - 1]}/{mes.slice(0, 4)}</b>
          {mes < atual
            ? <Link href={`/fabrica?mes=${somarMes(mes, 1)}`} className="icone-btn" aria-label="Próximo mês"><IcAvancar /></Link>
            : <span style={{ width: 44 }} />}
        </div>

        <div className="resumo" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#d4d4d8" }}>{lista.length} pedido{lista.length === 1 ? "" : "s"}</span><b>{reais(valor)}</b>
          </div>
          <div style={{ height: 1, background: "#3f3f46" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ color: "#fde68a" }}>Comissão do vendedor</span>
            <span style={{ fontSize: 26, fontWeight: 700, color: "#fde68a" }}>{reais(comissao)}</span>
          </div>
        </div>

        {lista.length === 0 && <div className="vazio">Nenhum pedido da fábrica neste mês.</div>}
        {lista.map((p) => (
          <ItemFabrica key={p.id} id={p.id} data={p.data} valorCentavos={p.valorCentavos} comissaoCentavos={p.comissaoCentavos} pct={porcento(Number(p.comissaoPct) / 100)} />
        ))}
      </div>

      <footer className="rodape">
        <Link href="/fabrica/novo" className="btn largo"><IcMais size={20} /> Novo pedido da fábrica</Link>
      </footer>
    </main>
  );
}
