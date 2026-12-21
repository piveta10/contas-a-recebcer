import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirAdmin } from "@/lib/auth";
import { resumoVeiculo } from "@/lib/veiculos";
import { dataBR, dataHoraBR, hoje, kmBR, MESES, reais, somarMes } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { IcAvancar, IcVoltar } from "@/components/Icones";
import { EncerrarSemKm } from "@/components/EncerrarSemKm";

export const dynamic = "force-dynamic";

const Quadro = ({ t, v, d }: { t: string; v: string; d?: string }) => (
  <div className="card" style={{ padding: "10px 12px" }}><div className="dica">{t}</div><b style={{ fontSize: 17 }}>{v}</b>{d && <div className="dica">{d}</div>}</div>
);

export default async function MesDoVeiculo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mes?: string }> }) {
  const u = await exigirAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  const sp = await searchParams;
  const atual = hoje().slice(0, 7);
  const mes = sp.mes && /^20\d{2}-(0[1-9]|1[0-2])$/.test(sp.mes) && sp.mes <= atual ? sp.mes : atual;
  const r = await resumoVeiculo(id, mes);
  if (!r) notFound();

  return (
    <main className="tela">
      <Topo titulo={`${r.veiculo.nome} · ${r.veiculo.placa}`} usuario={u} voltar="/veiculos"
        direita={<Link href={`/veiculos/novo?id=${id}`} className="btn sec peq" style={{ height: 44 }}>Editar</Link>} />
      <div className="conteudo">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Link href={`/veiculos/${id}?mes=${somarMes(mes, -1)}`} className="icone-btn" aria-label="Mês anterior"><IcVoltar /></Link>
          <b>{MESES[Number(mes.slice(5)) - 1]}/{mes.slice(0, 4)}</b>
          {mes < atual ? <Link href={`/veiculos/${id}?mes=${somarMes(mes, 1)}`} className="icone-btn" aria-label="Próximo mês"><IcAvancar /></Link> : <span style={{ width: 44 }} />}
        </div>

        <div className="resumo" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#d4d4d8" }}>Combustível</span><b>{reais(r.combustivel)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#d4d4d8" }}>Custo extra</span><b>{reais(r.extra)}</b></div>
          <div style={{ height: 1, background: "#3f3f46" }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", color: "#fde68a" }}>
            <span>Custo operacional</span><span style={{ fontSize: 26, fontWeight: 700 }}>{reais(r.operacional)}</span>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Quadro t="Km rodado" v={`${kmBR(r.rodado)} km`} />
          <Quadro t="Km livres (sem registro)" v={`${kmBR(r.livres)} km`} />
          <Quadro t="Média de consumo" v={r.media ? `${r.media.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km/l` : "—"} d={r.media ? "desde o 1º abastecimento" : "a partir do 2º abastecimento"} />
          <Quadro t="Custo por km" v={r.custoPorKm === null ? "—" : reais(r.custoPorKm)} d="do mês" />
        </div>

        <div className="grupo">DIAS</div>
        {r.dias.length === 0 && <div className="vazio">Nenhum dia neste mês.</div>}
        {r.dias.map((d) => {
          const gasto = d.combustivel + d.extra;
          if (!d.finalizadoEm)
            return (
              <div key={d.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 10, background: "var(--verde-claro)", borderColor: "#abefc6" }}>
                <Link href={`/veiculos/${id}/dia/${d.id}`} style={{ display: "flex", justifyContent: "space-between", gap: 8, color: "inherit", textDecoration: "none" }}>
                  <div className="min0">
                    <div className="nome">{dataBR(d.data, true)} · {d.pessoa}</div>
                    <div className="sub" style={{ color: "var(--verde)", fontWeight: 600 }}>em andamento desde {dataHoraBR(d.iniciadoEm)} · km {kmBR(d.kmInicial)}</div>
                    {d.livres > 0 && <span className="etiqueta parcial">+ {kmBR(d.livres)} km livres antes</span>}
                  </div>
                  <b style={{ whiteSpace: "nowrap" }}>{gasto ? reais(gasto) : "sem gasto"}</b>
                </Link>
                <EncerrarSemKm id={d.id} pessoa={d.pessoa} hrefFinalizar={`/veiculos/${id}/dia/${d.id}`} />
              </div>
            );
          return (
            <Link key={d.id} href={`/veiculos/${id}/dia/${d.id}`} className="card item-conta" style={{ alignItems: "center", ...(d.aguardandoKm ? { background: "var(--laranja-claro)", borderColor: "#fedf89" } : {}) }}>
              <div className="min0">
                <div className="nome">{dataBR(d.data, true)} · {d.pessoa}</div>
                <div className="sub">{kmBR(d.kmInicial)} → {d.kmFinal === null ? "?" : kmBR(d.kmFinal)}</div>
                {d.livres > 0 && <span className="etiqueta parcial">+ {kmBR(d.livres)} km livres antes</span>}
                {d.aguardandoKm && <span className="etiqueta pendente">aguardando km</span>}
                {d.kmEstranho && <span className="etiqueta exclusao">confira: km menor que o dia anterior</span>}
              </div>
              <div className="dir">
                <div className="valor">{d.aguardandoKm ? "— km" : `${kmBR(d.rodado)} km`}</div>
                <div className="sub">{gasto ? reais(gasto) : "sem gasto"}</div>
              </div>
            </Link>
          );
        })}
        {r.dias.length > 0 && <p className="dica" style={{ textAlign: "center" }}>Toque num dia para corrigir. Os custos entram no Lucro quando o dia é finalizado ou encerrado.</p>}
      </div>
    </main>
  );
}
