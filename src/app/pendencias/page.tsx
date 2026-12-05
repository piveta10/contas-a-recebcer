import Link from "next/link";
import { decidirPedido } from "@/lib/actions";
import { exigirAdmin } from "@/lib/auth";
import { listarPendencias } from "@/lib/consultas";
import { dataBR, dataHoraBR, reais } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { BotaoEnviar } from "@/components/FormAcao";

export const dynamic = "force-dynamic";

const TIPO = { baixa: "BAIXA", exclusao: "EXCLUSÃO", edicao: "EDIÇÃO", pagamento: "PAGAMENTO" };

export default async function Pendencias() {
  const u = await exigirAdmin();
  const lista = await listarPendencias();

  return (
    <main className="tela">
      <Topo titulo={`Pendências (${lista.length})`} usuario={u} voltar="/" />
      <div className="conteudo">
        {lista.length === 0 && <div className="vazio">Nenhum pedido aguardando.</div>}
        {lista.map((p) => {
          const d = p.s.dados;
          const novoTotal = d ? d.itens.reduce((s, i) => s + (i.quantidade ?? 1) * i.valorCentavos, 0) : 0;
          const txt = (i: { codigo: string; quantidade?: number; valorCentavos: number }) =>
            `${i.quantidade ?? 1}× ${i.codigo} ${reais(i.valorCentavos)}`;
          return (
            <div key={p.s.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className={`etiqueta ${p.s.tipo}`} style={{ marginTop: 0 }}>{TIPO[p.s.tipo]}</span>
                <span className="dica">{p.por} · {dataHoraBR(p.s.solicitadoEm)}</span>
              </div>
              <Link href={`/contas/${p.s.contaId}`} style={{ display: "flex", justifyContent: "space-between", color: "inherit", textDecoration: "none" }}>
                <b>{p.clienteNome}</b><b>{reais(p.totalCentavos)}</b>
              </Link>

              {p.s.tipo === "edicao" && d && (
                <div style={{ fontSize: 13, background: "#f4f4f5", borderRadius: 8, padding: "8px 10px", display: "flex", flexDirection: "column", gap: 4 }}>
                  {d.clienteId !== p.clienteId && <div>Cliente: <s className="dica">{p.clienteNome}</s> → <b>{p.novoClienteNome}</b></div>}
                  {d.vencimento !== p.vencimento && <div>Vencimento: <s className="dica">{dataBR(p.vencimento)}</s> → <b>{dataBR(d.vencimento)}</b></div>}
                  {novoTotal !== p.totalCentavos && <div>Total: <s className="dica">{reais(p.totalCentavos)}</s> → <b>{reais(novoTotal)}</b></div>}
                  <div className="dica">Antes: {p.itensAtuais.map(txt).join(", ")}</div>
                  <div>Depois: {d.itens.map(txt).join(", ")}</div>
                </div>
              )}
              {p.s.tipo === "pagamento" && p.s.valorCentavos && (
                <div style={{ fontSize: 13, background: "#f4f4f5", borderRadius: 8, padding: "8px 10px", display: "flex", flexDirection: "column", gap: 4 }}>
                  <div>Recebido: <b>{reais(p.s.valorCentavos)}</b>{p.s.pagoEm ? ` em ${dataBR(p.s.pagoEm)}` : ""}</div>
                  <div className="dica">
                    Falta hoje {reais(p.totalCentavos - p.pagoCentavos)}
                    {p.s.valorCentavos >= p.totalCentavos - p.pagoCentavos ? " · quita a conta" : ` · depois falta ${reais(p.totalCentavos - p.pagoCentavos - p.s.valorCentavos)}`}
                  </div>
                </div>
              )}
              {p.s.motivo && <div className="dica">Motivo: “{p.s.motivo}”</div>}

              <form action={decidirPedido} className="linha">
                <input type="hidden" name="solicitacaoId" value={p.s.id} />
                <BotaoEnviar className="btn sec peq" name="decisao" value="recusar">Recusar</BotaoEnviar>
                <BotaoEnviar className={`btn peq${p.s.tipo === "exclusao" ? " perigo" : ""}`} name="decisao" value="aprovar">
                  {p.s.tipo === "exclusao" ? "Aprovar exclusão" : "Aprovar"}
                </BotaoEnviar>
              </form>
            </div>
          );
        })}
        <p className="dica" style={{ textAlign: "center" }}>Tudo fica registrado: quem pediu, quem aprovou e quando.</p>
      </div>
    </main>
  );
}
