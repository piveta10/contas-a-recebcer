// Funções puras de formatação (servem no servidor e no navegador)

const fmtMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const reais = (centavos: number) => fmtMoeda.format(centavos / 100);

/** "129,50", "129.50", "1.234,50" ou "1.500" (ponto de milhar = mil e quinhentos) -> centavos. Retorna null se inválido. */
export function paraCentavos(txt: string): number | null {
  const limpo = txt.trim().replace(/\s|R\$/g, "");
  if (!limpo) return null;
  const milhar = /^[1-9]\d{0,2}(\.\d{3})+$/.test(limpo); // "1.500" não é R$ 1,50
  const normal = limpo.includes(",") || milhar ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/** Comissão do vendedor sobre o pedido da fábrica (%). Vale para os próximos pedidos. */
export const COMISSAO_PCT = 5;
export const comissaoDe = (valorCentavos: number) => Math.round((valorCentavos * COMISSAO_PCT) / 100);

/** Nome do gasto na tela: "Salário do motorista" ou o que o admin escreveu */
export const nomeGasto = (g: { tipo: "salario" | "outro"; descricao: string | null }) =>
  g.tipo === "salario" ? "Salário do motorista" : g.descricao ?? "Outro gasto";

export const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/** "2026-12" + 1 -> "2027-01" */
export function somarMes(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** Acima disso num dia, a confirmação do km final vem com sinal de aviso */
export const KM_AVISO = 500;
export const kmBR = (km: number) => km.toLocaleString("pt-BR");
export const litrosBR = (l: string | number | null) => Number(l ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 });

/** Km do painel: "52265", "52.265" ou "52265,3" -> 52265. Retorna null se inválido. */
export function paraKm(txt: string): number | null {
  let t = txt.trim().toLowerCase().replace(/\s|km/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, "");
  if (!/^\d+([.,]\d+)?$/.test(t)) return null;
  const n = Math.floor(Number(t.replace(",", ".")));
  return n <= 9_999_999 ? n : null;
}

/** Litros da bomba: "20,35" ou "20.350" (a bomba mostra 3 casas) -> 20.35. Retorna null se inválido. */
export function paraLitros(txt: string): number | null {
  const t = txt.trim().toLowerCase().replace(/\s|l$/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Math.round(Number(t) * 1000) / 1000;
  return n > 0 && n <= 1000 ? n : null;
}

export const centavosParaTexto = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** Data de hoje em São Paulo, formato AAAA-MM-DD */
export function hoje(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function somarDias(iso: string, dias: number): string {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diasEntre(deIso: string, ateIso: string): number {
  return Math.round((Date.parse(ateIso + "T12:00:00Z") - Date.parse(deIso + "T12:00:00Z")) / 86400000);
}

/** "2026-11-30" -> "30/11/2026" (ou "30/11" com curto) */
export function dataBR(iso: string, curto = false): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return curto ? `${d}/${m}` : `${d}/${m}/${a}`;
}

/** 0.345 -> "34,5%" */
export const porcento = (fracao: number) =>
  new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 }).format(fracao);

/** Data (dd/mm/aaaa) de um instante, no fuso de São Paulo */
export const dataDoInstante = (d: Date | string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(d));

export function dataHoraBR(d: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

/** Situação de uma conta aberta em relação a hoje */
export function situacao(vencimento: string, hojeIso = hoje()) {
  const dias = diasEntre(hojeIso, vencimento);
  if (dias < 0) return { grupo: "vencida" as const, texto: `${-dias} dia${dias === -1 ? "" : "s"} atrasada` };
  if (dias === 0) return { grupo: "hoje" as const, texto: "vence hoje" };
  return { grupo: "proxima" as const, texto: `em ${dias} dia${dias === 1 ? "" : "s"}` };
}

type ItemTxt = { codigo: string; nome: string; quantidade?: number };

/** "2× 3310 · Esmalte Preto" (ou sem "1×") */
export const itemTexto = (i: ItemTxt) => `${(i.quantidade ?? 1) > 1 ? `${i.quantidade}× ` : ""}${i.codigo} · ${i.nome}`;

/** Texto do item para 1 item, ou "3 itens" */
export function resumoItens(c: { itens: ItemTxt[] }) {
  if (c.itens.length === 1) return itemTexto(c.itens[0]);
  return `${c.itens.length} itens`;
}
