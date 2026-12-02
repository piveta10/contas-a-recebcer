import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelarPedido, darBaixa, excluirConta } from "@/lib/actions";
import { exigirUsuario } from "@/lib/auth";
import { detalheConta } from "@/lib/consultas";
import { dataBR, dataDoInstante, dataHoraBR, hoje, porcento, reais, situacao } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { BotaoEnviar } from "@/components/FormAcao";
import { IcCheck, IcRelogio } from "@/components/Icones";
import { EnviarPedido } from "@/components/EnviarPedido";

export const dynamic = "force-dynamic";

const PEDIDO = { baixa: "Baixa pendente", exclusao: "Exclusão pendente", edicao: "Edição pendente" };

export default async function DetalheConta({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ novo?: string }>;
}) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  const recemCriado = (await searchParams).novo === "1";
  const c = await detalheConta(id);
  if (!c) notFound();

  const admin = u.papel === "admin";
  const aberta = c.status === "aberta";
  const s = situacao(c.vencimento, hoje());
  const bloqueada = !!c.pendente;

  // lucro: calculado só para o admin (o operador nunca recebe custo)
  const lucroAdmin = admin
    ? (() => {
        const comCusto = c.itens.filter((i) => i.custoCentavos !== null);
        const venda = comCusto.reduce((s, i) => s + i.quantidade * i.valorCentavos, 0);
        const custo = comCusto.reduce((s, i) => s + i.quantidade * (i.custoCentavos ?? 0), 0);
        return { venda, custo, lucro: venda - custo, semCusto: c.itens.length - comCusto.length };
      })()
    : null;

  return (
    <main className="tela">
      <Topo titulo={`Pedido nº ${c.id}`} usuario={u} voltar="/" />
      <div className="conteudo">
        {recemCriado && (
          <div className="aviso" style={{ background: "var(--verde-claro)", borderColor: "#abefc6", color: "var(--verde)" }}>
            <IcCheck size={18} />
            <span><b>Pedido salvo.</b> Já está em Contas a receber, vencendo em {dataBR(c.vencimento)}.</span>
          </div>
        )}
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
          {c.observacao && <div style={{ fontSize: 14 }}>Obs.: {c.observacao}</div>}
          <div className="dica">Lançado por {c.criador ?? "-"} em {dataHoraBR(c.criadoEm)}</div>
        </div>

        {lucroAdmin && (
          <div className="card" style={{ background: "var(--verde-claro)", borderColor: "#abefc6", display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b style={{ color: "var(--verde)" }}>Lucro deste pedido</b>
              <span className="etiqueta edicao" style={{ marginTop: 0 }}>SÓ ADMIN</span>
            </div>
            {lucroAdmin.venda > 0 ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Venda</span><span>{reais(lucroAdmin.venda)}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Custo</span><span>{reais(lucroAdmin.custo)}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 16, color: lucroAdmin.lucro < 0 ? "var(--vermelho)" : "var(--verde)", borderTop: "1px solid #abefc6", paddingTop: 6 }}>
                  <span>Lucro</span><span>{reais(lucroAdmin.lucro)} · {porcento(lucroAdmin.lucro / lucroAdmin.venda)}</span>
                </div>
              </>
            ) : null}
            {lucroAdmin.semCusto > 0 && (
              <div className="dica">
                {lucroAdmin.semCusto === c.itens.length ? "Pedido lançado sem custo cadastrado: fora do cálculo de lucro." : `${lucroAdmin.semCusto} item(ns) sem custo ficaram fora do cálculo.`}
              </div>
            )}
          </div>
        )}

        {c.status !== "cancelada" && (
          <EnviarPedido
            pedido={{
              numero: c.id,
              cliente: c.clienteNome,
              data: dataDoInstante(c.criadoEm),
              vencimento: dataBR(c.vencimento),
              itens: c.itens.map((i) => ({
                qtd: i.quantidade,
                codigo: i.codigo,
                nome: i.nome,
                subtotal: reais(i.quantidade * i.valorCentavos),
              })),
              total: reais(c.totalCentavos),
              observacao: c.observacao,
              lancadoPor: c.criador ?? "-",
            }}
          />
        )}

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
