import Link from "next/link";
import type { ContaLista } from "@/lib/consultas";
import { dataBR, reais, resumoItens, situacao } from "@/lib/format";
import { IcAvancar } from "./Icones";

const NOME_PEDIDO = { baixa: "Baixa pendente", exclusao: "Exclusão pendente", edicao: "Edição pendente", pagamento: "Pagamento pendente" };
const corData = (grupo: string) => (grupo === "vencida" ? "vencida-txt" : grupo === "hoje" ? "hoje-txt" : "");

/** Cartão de um pedido. Na tela do cliente (semCliente) o título é o número do pedido. */
export function ItemConta({ c, h, semCliente = false }: { c: ContaLista; h: string; semCliente?: boolean }) {
  const s = situacao(c.vencimento, h);
  return (
    <Link href={`/contas/${c.id}`} className={`card item-conta ${s.grupo}`}>
      <div className="min0">
        <div className="nome">{semCliente ? `nº ${c.id}` : c.clienteNome}</div>
        <div className="sub">{semCliente ? "" : `nº ${c.id} · `}{resumoItens(c)}</div>
        {c.pagoCentavos > 0 && <span className="etiqueta parcial">PARCIAL · de {reais(c.totalCentavos)}</span>}{" "}
        {c.pendente && <span className="etiqueta pendente">{NOME_PEDIDO[c.pendente]}</span>}
      </div>
      <div className="dir">
        <div className="valor">{reais(c.saldoCentavos)}</div>
        <div className={`sub ${corData(s.grupo)}`}>{dataBR(c.vencimento, true)} · {s.texto}</div>
      </div>
    </Link>
  );
}

/** Cartão único do cliente que tem mais de um pedido em aberto (lista já ordenada por vencimento). */
export function ItemCliente({ contas, h }: { contas: ContaLista[]; h: string }) {
  const antiga = contas[0];
  const s = situacao(antiga.vencimento, h);
  const vencidos = contas.filter((c) => situacao(c.vencimento, h).grupo === "vencida").length;
  const pendentes = contas.filter((c) => c.pendente).length;
  const todosVencidos = vencidos === contas.length;
  return (
    <Link href={`/clientes/${antiga.clienteId}`} className={`card item-conta ${s.grupo}`} style={{ alignItems: "center" }}>
      <div className="min0" style={{ flex: 1 }}>
        <div className="nome">{antiga.clienteNome}</div>
        <span className="etiqueta edicao">
          {contas.length} pedidos{vencidos > 0 && !todosVencidos ? ` · ${vencidos} vencido${vencidos === 1 ? "" : "s"}` : ""}
        </span>{" "}
        {pendentes > 0 && <span className="etiqueta pendente">{pendentes} aguardando</span>}
      </div>
      <div className="dir">
        <div className="valor">{reais(contas.reduce((t, c) => t + c.saldoCentavos, 0))}</div>
        <div className={`sub ${corData(s.grupo)}`}>{s.grupo === "vencida" ? "desde " : ""}{dataBR(antiga.vencimento, true)} · {s.texto.replace(/ atrasada$/, "")}</div>
      </div>
      <IcAvancar size={18} />
    </Link>
  );
}
