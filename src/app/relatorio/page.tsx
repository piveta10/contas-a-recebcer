import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { listarContas, type FiltroStatus } from "@/lib/consultas";
import { dataBR, hoje, itemTexto, reais, resumoItens, situacao } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { PdfBotoes } from "@/components/PdfBotoes";
import { RelatorioFabrica } from "@/components/RelatorioFabrica";
import { RelatorioCombustivel, RelatorioExtra } from "@/components/RelatorioVeiculos";

export const dynamic = "force-dynamic";

const STATUS: { v: FiltroStatus; rotulo: string }[] = [
  { v: "aberta", rotulo: "Em aberto" },
  { v: "vencida", rotulo: "Vencidas" },
  { v: "paga", rotulo: "Pagas" },
  { v: "cancelada", rotulo: "Excluídas" },
  { v: "todas", rotulo: "Todas" },
];

/** Opções que só o admin vê */
type SoAdmin = "fabrica" | "combustivel" | "extra";
const SO_ADMIN: { v: SoAdmin; rotulo: string }[] = [
  { v: "fabrica", rotulo: "Fábrica" },
  { v: "combustivel", rotulo: "Combustível" },
  { v: "extra", rotulo: "Custo extra" },
];

const dataValida = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);

export default async function Relatorio({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string; status?: string; de?: string; ate?: string; busca?: string }>;
}) {
  const u = await exigirUsuario();
  const sp = await searchParams;
  const especial = u.papel === "admin" ? SO_ADMIN.find((s) => s.v === sp.status)?.v : undefined; // operador nunca chega aqui
  const status = (STATUS.find((s) => s.v === sp.status)?.v ?? "aberta") as FiltroStatus;
  const cliente = sp.cliente?.trim() ?? "";
  const de = dataValida(sp.de);
  const ate = dataValida(sp.ate);
  const h = hoje();

  const qs = (st: FiltroStatus | SoAdmin) => {
    const p = new URLSearchParams();
    p.set("status", st);
    if (cliente) p.set("cliente", cliente);
    if (de) p.set("de", de);
    if (ate) p.set("ate", ate);
    return `/relatorio?${p}`;
  };
  const opcoes: { v: FiltroStatus | SoAdmin; rotulo: string }[] = u.papel === "admin" ? [...STATUS, ...SO_ADMIN] : STATUS;
  const escolhida = especial ?? status;
  const chips = (
    <div className="chips" role="tablist" aria-label="Situação">
      {opcoes.map((s) => (
        <Link key={s.v} href={qs(s.v)} className={`chip${s.v === escolhida ? " ativo" : ""}`} role="tab" aria-selected={s.v === escolhida}>
          {s.rotulo}
        </Link>
      ))}
    </div>
  );

  if (especial) {
    return (
      <main className="tela">
        <Topo titulo="Relatório" usuario={u} voltar="/" />
        {especial === "fabrica" && <RelatorioFabrica usuario={u} de={de} ate={ate} chips={chips} />}
        {especial === "combustivel" && <RelatorioCombustivel usuario={u} de={de} ate={ate} chips={chips} />}
        {especial === "extra" && <RelatorioExtra usuario={u} de={de} ate={ate} busca={sp.busca?.trim().slice(0, 100) ?? ""} chips={chips} />}
      </main>
    );
  }

  const lista = await listarContas({ status, cliente, de, ate });
  // em aberto: só o que falta receber (descontando pagamentos parciais)
  const total = lista.reduce((s, c) => s + c.saldoCentavos, 0);

  const sitTxt = (c: (typeof lista)[number]) =>
    c.status === "paga"
      ? "Paga"
      : c.status === "cancelada"
        ? "Excluída"
        : situacao(c.vencimento, h).texto + (c.pagoCentavos > 0 ? ` · parcial, falta de ${reais(c.totalCentavos)}` : "");

  const rotuloStatus = STATUS.find((s) => s.v === status)!.rotulo;
  const filtrosTexto = [
    rotuloStatus,
    cliente && `Cliente: "${cliente}"`,
    (de || ate) && `Vencimento ${de ? "de " + dataBR(de) : ""} ${ate ? "até " + dataBR(ate) : ""}`.trim(),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="tela">
      <Topo titulo="Relatório" usuario={u} voltar="/" />
      <div className="conteudo">
        {chips}
        <form style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input type="hidden" name="status" value={status} />
          <input name="cliente" type="search" defaultValue={cliente} className="input" placeholder="Pesquisar cliente" aria-label="Pesquisar cliente" />
          <div className="linha">
            <div className="campo"><label htmlFor="de" className="dica">Vencimento de</label><input id="de" name="de" type="date" defaultValue={de} className="input peq" /></div>
            <div className="campo"><label htmlFor="ate" className="dica">até</label><input id="ate" name="ate" type="date" defaultValue={ate} className="input peq" /></div>
          </div>
          <button type="submit" className="btn sec peq">Pesquisar</button>
        </form>

        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="tabela">
            <thead>
              <tr><th>Cliente / tinta</th><th>Venc.</th><th className="num">Valor</th></tr>
            </thead>
            <tbody>
              {lista.map((c) => {
                const g = c.status === "aberta" ? situacao(c.vencimento, h).grupo : null;
                return (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/contas/${c.id}`} style={{ color: "inherit", textDecoration: "none" }}><b>{c.clienteNome}</b></Link>
                      <div className="dica">{resumoItens(c)} · {sitTxt(c)}</div>
                    </td>
                    <td className={g === "vencida" ? "vencida-txt" : g === "hoje" ? "hoje-txt" : undefined}>{dataBR(c.vencimento, true)}</td>
                    <td className="num">{reais(c.saldoCentavos)}</td>
                  </tr>
                );
              })}
              {lista.length === 0 && <tr><td colSpan={3} className="vazio">Nada encontrado.</td></tr>}
            </tbody>
            <tfoot>
              <tr><td colSpan={2}>Total ({lista.length} conta{lista.length === 1 ? "" : "s"})</td><td className="num">{reais(total)}</td></tr>
            </tfoot>
          </table>
        </div>
      </div>

      <footer className="rodape">
        <PdfBotoes
          titulo="Relatório de contas – Fiado"
          filtros={filtrosTexto}
          emitidoPor={u.nome}
          cabecalho={["Cliente", "Tintas", "Vencimento", "Situação", "Valor"]}
          direita={[4]}
          rodape={["", "", "", `${lista.length} conta(s)`, reais(total)]}
          linhas={lista.map((c) => [
            c.clienteNome,
            c.itens.map((i) => `${itemTexto(i)} (${reais(i.quantidade * i.valorCentavos)})`).join("\n"),
            dataBR(c.vencimento),
            sitTxt(c),
            reais(c.saldoCentavos),
          ])}
        />
      </footer>
    </main>
  );
}
