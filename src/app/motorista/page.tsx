import Link from "next/link";
import { sair } from "@/lib/actions";
import { exigirMotorista } from "@/lib/auth";
import { jornadaAberta, listarVeiculos } from "@/lib/veiculos";
import { dataBR, dataHoraBR, hoje, kmBR, litrosBR, reais } from "@/lib/format";
import { IniciarForm } from "@/components/MotoristaForms";
import { IcBomba, IcCarro, IcCheck, IcFerramenta, IcVoltar } from "@/components/Icones";

export const dynamic = "force-dynamic";

/** Tela única do motorista. O admin entra pelo Menu › Dirigir e pode voltar ao app a qualquer momento. */
export default async function Motorista({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const u = await exigirMotorista();
  const admin = u.papel === "admin";
  const [j, { ok }] = await Promise.all([jornadaAberta(u.id), searchParams]);

  return (
    <main className="tela">
      <header className="topo" style={{ padding: "10px 12px" }}>
        {admin ? <Link href="/" className="icone-btn" aria-label="Voltar para o app"><IcVoltar /></Link> : <span style={{ padding: "0 6px", display: "flex" }}><IcCarro size={26} /></span>}
        <h1>{j ? `${j.veiculo} · ${j.placa}` : `Olá, ${u.nome}`}</h1>
        {!admin && !j && <form action={sair}><button type="submit" className="btn sec peq" style={{ height: 44 }}>Sair</button></form>}
      </header>

      {!j ? (
        <>
          {ok === "1" && (
            <div style={{ padding: "0 16px 12px" }}>
              <div className="aviso" role="status" style={{ background: "var(--verde-claro)", borderColor: "#abefc6", color: "var(--verde)", fontSize: 15, fontWeight: 600 }}><IcCheck size={20} /> Dia finalizado.</div>
            </div>
          )}
          <IniciarForm veiculos={(await listarVeiculos()).map(({ id, nome, placa, emUsoPor }) => ({ id, nome, placa, emUsoPor }))} />
        </>
      ) : (
        <>
          <div className="conteudo" style={{ gap: 16 }}>
            {j.data !== hoje() && <div className="aviso" style={{ fontSize: 15 }}>Este trabalho é do dia {dataBR(j.data)} e não foi finalizado. Finalize com o km e inicie de novo.</div>}
            <div className="resumo" style={{ background: "var(--verde)" }}>
              <div><small style={{ color: "#fff", fontSize: 13 }}>Trabalho iniciado em {dataHoraBR(j.iniciadoEm)}</small><strong>Km {kmBR(j.kmInicial)}</strong></div>
            </div>
            <div className="linha" style={{ gap: 12 }}>
              <Link href="/motorista/abastecer" className="acao-grande azul"><IcBomba size={32} />Abastecer</Link>
              <Link href="/motorista/extra" className="acao-grande laranja"><IcFerramenta size={32} />Custo extra</Link>
            </div>
            {j.gastos.length > 0 && (
              <>
                <div className="grupo">LANÇADO</div>
                <div className="card" style={{ padding: "0 14px" }}>
                  {j.gastos.map((g, i) => (
                    <div key={g.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "12px 0", borderTop: i ? "1px solid var(--borda)" : 0 }}>
                      <div className="min0" style={{ overflowWrap: "anywhere" }}>
                        <b>{g.tipo === "extra" ? g.descricao : "Abastecimento"}</b>
                        <div className="dica" style={{ fontSize: 13 }}>{g.tipo === "extra" ? "custo extra" : `km ${kmBR(g.km ?? 0)} · ${litrosBR(g.litros)} litros`}</div>
                      </div>
                      <b style={{ whiteSpace: "nowrap" }}>{reais(g.valorCentavos)}</b>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <footer className="rodape"><Link href="/motorista/finalizar" className="btn largo grande perigo">Finalizar o dia</Link></footer>
        </>
      )}
    </main>
  );
}
