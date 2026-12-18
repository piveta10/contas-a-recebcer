import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { contarPendencias, listarContas, type ContaLista } from "@/lib/consultas";
import { hoje, reais, situacao } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { ItemCliente, ItemConta } from "@/components/ItemConta";
import { IcAvancar, IcBusca, IcMais, IcRelogio } from "@/components/Icones";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const u = await exigirUsuario();
  const h = hoje();
  const [lista, pendencias] = await Promise.all([
    listarContas({ status: "aberta" }),
    u.papel === "admin" ? contarPendencias() : 0, // pedidos do operador esperando o admin
  ]);
  const total = lista.reduce((s, c) => s + c.saldoCentavos, 0); // só o que falta receber
  // junta os pedidos por cliente; a lista vem por vencimento, então o 1º de cada cliente é o mais antigo
  const porCliente = new Map<number, ContaLista[]>();
  for (const c of lista) porCliente.set(c.clienteId, [...(porCliente.get(c.clienteId) ?? []), c]);
  const clientes = [...porCliente.values()];
  const vencidas = lista.filter((c) => situacao(c.vencimento, h).grupo === "vencida").length;
  const grupos = [
    { g: "vencida", titulo: "VENCIDAS" },
    { g: "hoje", titulo: "VENCE HOJE" },
    { g: "proxima", titulo: "PRÓXIMAS" },
  ].map((x) => ({ ...x, clientes: clientes.filter((cs) => situacao(cs[0].vencimento, h).grupo === x.g) }));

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
            {clientes.length} cliente{clientes.length === 1 ? "" : "s"} · {lista.length} conta{lista.length === 1 ? "" : "s"}
            {vencidas > 0 && (
              <><br /><span style={{ color: "#fca5a5" }}>{vencidas} vencida{vencidas === 1 ? "" : "s"}</span></>
            )}
          </div>
        </div>

        {lista.length === 0 && <div className="vazio">Nenhuma conta em aberto.</div>}

        {grupos.flatMap((x) =>
          x.clientes.length
            ? [
                <div key={x.g} className={`grupo ${x.g}`}>{x.titulo}</div>,
                ...x.clientes.map((cs) =>
                  cs.length > 1 ? <ItemCliente key={cs[0].id} contas={cs} h={h} /> : <ItemConta key={cs[0].id} c={cs[0]} h={h} />,
                ),
              ]
            : [],
        )}
      </div>

      <footer className="rodape">
        <Link href="/contas/nova" className="btn largo"><IcMais size={20} /> Novo pedido</Link>
      </footer>
    </main>
  );
}
