import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { contarPendencias, listarContas, type ContaLista } from "@/lib/consultas";
import { dataBR, hoje, reais, resumoItens, situacao } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { IcAvancar, IcBusca, IcMais, IcRelogio } from "@/components/Icones";

export const dynamic = "force-dynamic";

const NOME_PEDIDO = { baixa: "Baixa pendente", exclusao: "Exclusão pendente", edicao: "Edição pendente", pagamento: "Pagamento pendente" };

function Item({ c, h }: { c: ContaLista; h: string }) {
  const s = situacao(c.vencimento, h);
  return (
    <Link href={`/contas/${c.id}`} className={`card item-conta ${s.grupo}`}>
      <div className="min0">
        <div className="nome">{c.clienteNome}</div>
        <div className="sub">nº {c.id} · {resumoItens(c)}</div>
        {c.pagoCentavos > 0 && <span className="etiqueta parcial">PARCIAL · de {reais(c.totalCentavos)}</span>}{" "}
        {c.pendente && <span className="etiqueta pendente">{NOME_PEDIDO[c.pendente]}</span>}
      </div>
      <div className="dir">
        <div className="valor">{reais(c.saldoCentavos)}</div>
        <div className={`sub ${s.grupo === "vencida" ? "vencida-txt" : s.grupo === "hoje" ? "hoje-txt" : ""}`}>
          {dataBR(c.vencimento, true)} · {s.texto}
        </div>
      </div>
    </Link>
  );
}

export default async function Inicio() {
  const u = await exigirUsuario();
  const h = hoje();
  const [lista, pendencias] = await Promise.all([
    listarContas({ status: "aberta" }),
    u.papel === "admin" ? contarPendencias() : 0, // pedidos do operador esperando o admin
  ]);
  const total = lista.reduce((s, c) => s + c.saldoCentavos, 0); // só o que falta receber
  const grupos = {
    vencida: lista.filter((c) => situacao(c.vencimento, h).grupo === "vencida"),
    hoje: lista.filter((c) => situacao(c.vencimento, h).grupo === "hoje"),
    proxima: lista.filter((c) => situacao(c.vencimento, h).grupo === "proxima"),
  };

  return (
    <main className="tela">
      <Topo
        titulo="Fiado"
        usuario={u}
        direita={<Link href="/relatorio" className="icone-btn" aria-label="Pesquisar"><IcBusca /></Link>}
      />
      <div className="conteudo">
        {pendencias > 0 && (
          <Link href="/pendencias" className="aviso" style={{ alignItems: "center", minHeight: 52, fontSize: 15, fontWeight: 600, textDecoration: "none" }}>
            <IcRelogio />
            <span style={{ flex: 1 }}>{pendencias} pedido{pendencias === 1 ? "" : "s"} do operador para aprovar</span>
            <IcAvancar size={20} />
          </Link>
        )}
        <div className="resumo">
          <div>
            <small>Total a receber</small>
            <strong>{reais(total)}</strong>
          </div>
          <div style={{ textAlign: "right", fontSize: 12, color: "#d4d4d8" }}>
            {lista.length} conta{lista.length === 1 ? "" : "s"}
            {grupos.vencida.length > 0 && (
              <><br /><span style={{ color: "#fca5a5" }}>{grupos.vencida.length} vencida{grupos.vencida.length === 1 ? "" : "s"}</span></>
            )}
          </div>
        </div>

        {lista.length === 0 && <div className="vazio">Nenhuma conta em aberto.</div>}

        {grupos.vencida.length > 0 && <div className="grupo vencida">VENCIDAS</div>}
        {grupos.vencida.map((c) => <Item key={c.id} c={c} h={h} />)}
        {grupos.hoje.length > 0 && <div className="grupo hoje">VENCE HOJE</div>}
        {grupos.hoje.map((c) => <Item key={c.id} c={c} h={h} />)}
        {grupos.proxima.length > 0 && <div className="grupo">PRÓXIMAS</div>}
        {grupos.proxima.map((c) => <Item key={c.id} c={c} h={h} />)}
      </div>

      <footer className="rodape">
        <Link href="/contas/nova" className="btn largo"><IcMais size={20} /> Novo pedido</Link>
      </footer>
    </main>
  );
}
