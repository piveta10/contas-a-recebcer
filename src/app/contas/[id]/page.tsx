import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelarPedido, darBaixa, excluirConta } from "@/lib/actions";
import { exigirUsuario } from "@/lib/auth";
import { detalheConta } from "@/lib/consultas";
import { dataBR, dataHoraBR, hoje, reais, situacao } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { BotaoEnviar } from "@/components/FormAcao";
import { IcRelogio } from "@/components/Icones";

export const dynamic = "force-dynamic";

const PEDIDO = { baixa: "Baixa pendente", exclusao: "Exclusão pendente", edicao: "Edição pendente" };

export default async function DetalheConta({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  const c = await detalheConta(id);
  if (!c) notFound();

  const admin = u.papel === "admin";
  const aberta = c.status === "aberta";
  const s = situacao(c.vencimento, hoje());
  const bloqueada = !!c.pendente;

  return (
    <main className="tela">
      <Topo titulo={`Conta nº ${c.id}`} usuario={u} voltar="/" />
      <div className="conteudo">
        {c.pendente && (
          <div className="aviso">
            <IcRelogio size={18} />
            <div style={{ flex: 1 }}>
              <b>{PEDIDO[c.pendente.s.tipo]}</b> · pedida por {c.pendente.por} em {dataHoraBR(c.pendente.s.solicitadoEm)}.
              {admin ? " Resolva em Pendências." : " Aguardando o admin."}
              {c.pendente.s.motivo && <div>Motivo: {c.pendente.s.motivo}</div>}
              {(admin || c.pendente.s.solicitadoPor === u.id) && (
                <form action={cancelarPedido} style={{ marginTop: 6 }}>
                  <input type="hidden" name="solicitacaoId" value={c.pendente.s.id} />
                  <BotaoEnviar className="btn sec peq">{admin ? "Recusar pedido" : "Desistir do pedido"}</BotaoEnviar>
                </form>
              )}
            </div>
          </div>
        )}
        {c.status === "paga" && <div className="aviso info">Paga em {c.fechadoEm ? dataHoraBR(c.fechadoEm) : "-"} (baixa por {c.fechador ?? "-"}).</div>}
        {c.status === "cancelada" && <div className="aviso" style={{ background: "var(--vermelho-claro)", borderColor: "var(--vermelho-borda)", color: "var(--vermelho)" }}>Conta excluída em {c.fechadoEm ? dataHoraBR(c.fechadoEm) : "-"} por {c.fechador ?? "-"}.</div>}

        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{c.clienteNome}</div>
            <div className={aberta ? (s.grupo === "vencida" ? "vencida-txt" : s.grupo === "hoje" ? "hoje-txt" : "dica") : "dica"} style={{ fontSize: 13 }}>
              Venc. {dataBR(c.vencimento)}{aberta ? ` · ${s.texto}` : ""}
            </div>
          </div>
          <table className="tabela">
            <tbody>
              {c.itens.map((i) => (
                <tr key={i.id}>
                  <td className="dica" style={{ width: 72 }}>{i.codigo}</td>
                  <td>
                    {i.nome}
                    <div className="dica">{i.quantidade} × {reais(i.valorCentavos)}</div>
                  </td>
                  <td className="num">{reais(i.quantidade * i.valorCentavos)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td /><td>Total</td><td className="num">{reais(c.totalCentavos)}</td></tr>
            </tfoot>
          </table>
          <div className="dica">Lançada por {c.criador ?? "-"} em {dataHoraBR(c.criadoEm)}</div>
        </div>

        {aberta && !admin && !bloqueada && (
          <p className="dica">Como operador, <b>Recebido</b>, <b>Editar</b> e <b>Excluir</b> viram pedidos para o admin aprovar.</p>
        )}
      </div>

      {aberta && !bloqueada && (
        <footer className="rodape" style={{ flexDirection: "column", alignItems: "stretch" }}>
          <form action={darBaixa}>
            <input type="hidden" name="contaId" value={c.id} />
            <BotaoEnviar className="btn largo">{admin ? "Recebido (dar baixa)" : "Pedir baixa (recebido)"}</BotaoEnviar>
          </form>
          <div className="linha">
            <Link href={`/contas/${c.id}/editar`} className="btn sec peq">{admin ? "Editar" : "Pedir edição"}</Link>
            <details className="acao">
              <summary className="btn perigo-sec peq" style={{ width: "100%" }}>{admin ? "Excluir" : "Pedir exclusão"}</summary>
              <form action={excluirConta} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <input type="hidden" name="contaId" value={c.id} />
                <input name="motivo" className="input peq" placeholder="Motivo (opcional)" />
                <BotaoEnviar className="btn perigo peq">Confirmar</BotaoEnviar>
              </form>
            </details>
          </div>
        </footer>
      )}
    </main>
  );
}
