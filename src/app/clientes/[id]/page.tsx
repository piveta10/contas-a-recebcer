import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { listarContas, nomeCliente } from "@/lib/consultas";
import { hoje, reais, situacao } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { ItemConta } from "@/components/ItemConta";

export const dynamic = "force-dynamic";

/** Pedidos em aberto de um cliente (aberto pelo cartão do cliente no Início). */
export default async function PedidosDoCliente({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  const [nome, lista] = await Promise.all([nomeCliente(id), listarContas({ status: "aberta", clienteId: id })]);
  if (!nome) notFound();

  const h = hoje();
  const grupos = [
    { g: "vencida", titulo: "VENCIDAS" },
    { g: "hoje", titulo: "VENCE HOJE" },
    { g: "proxima", titulo: "PRÓXIMAS" },
  ].map((x) => ({ ...x, contas: lista.filter((c) => situacao(c.vencimento, h).grupo === x.g) }));
  const vencidos = grupos[0].contas.length;

  return (
    <main className="tela">
      <Topo titulo={nome} usuario={u} voltar="/" />
      <div className="conteudo">
        <div className="resumo">
          <div>
            <small>Total que deve</small>
            <strong>{reais(lista.reduce((s, c) => s + c.saldoCentavos, 0))}</strong>
          </div>
          <div style={{ textAlign: "right", fontSize: 12, color: "#d4d4d8" }}>
            {lista.length} pedido{lista.length === 1 ? "" : "s"}
            {vencidos > 0 && <><br /><span style={{ color: "#fca5a5" }}>{vencidos} vencido{vencidos === 1 ? "" : "s"}</span></>}
          </div>
        </div>
        {lista.length === 0 && <div className="vazio">Nenhum pedido em aberto.</div>}
        {grupos.flatMap((x) =>
          x.contas.length
            ? [
                <div key={x.g} className={`grupo ${x.g}`}>{x.titulo}</div>,
                ...x.contas.map((c) => <ItemConta key={c.id} c={c} h={h} semCliente />),
              ]
            : [],
        )}
      </div>
    </main>
  );
}
