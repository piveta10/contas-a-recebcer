import Link from "next/link";
import { exigirAdmin } from "@/lib/auth";
import { listarVeiculos } from "@/lib/veiculos";
import { Topo } from "@/components/Topo";
import { IcAvancar, IcCarro, IcMais } from "@/components/Icones";

export const dynamic = "force-dynamic";

export default async function Veiculos() {
  const u = await exigirAdmin();
  const lista = await listarVeiculos(true);
  return (
    <main className="tela">
      <Topo titulo="Veículos" usuario={u} voltar="/" />
      <div className="conteudo">
        {lista.length === 0 && <div className="vazio">Nenhum veículo cadastrado.</div>}
        {lista.map((v) => (
          <Link key={v.id} href={`/veiculos/${v.id}`} className="card" style={{ display: "flex", alignItems: "center", gap: 12, color: "inherit", textDecoration: "none", opacity: v.ativo ? 1 : 0.55, ...(v.emUsoPor ? { background: "var(--verde-claro)", borderColor: "#abefc6" } : {}) }}>
            <IcCarro size={26} />
            <div className="min0" style={{ flex: 1 }}>
              <b>{v.nome}</b> <span className="dica">{v.placa}</span>
              {!v.ativo && <div className="dica">desativado</div>}
              {v.emUsoPor && <div><span className="etiqueta" style={{ background: "var(--verde)", color: "#fff" }}>em uso por {v.emUsoPor}</span></div>}
            </div>
            <IcAvancar size={18} />
          </Link>
        ))}
      </div>
      <footer className="rodape"><Link href="/veiculos/novo" className="btn largo"><IcMais size={20} /> Cadastrar veículo</Link></footer>
    </main>
  );
}
