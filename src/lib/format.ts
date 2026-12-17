// Funções puras de formatação (servem no servidor e no navegador)

const fmtMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const reais = (centavos: number) => fmtMoeda.format(centavos / 100);

/** "129,50" ou "129.50" ou "1.234,50" -> 12950 centavos. Retorna null se inválido. */
export function paraCentavos(txt: string): number | null {
  const limpo = txt.trim().replace(/\s|R\$/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/** Igual a paraCentavos, mas entende ponto de milhar sem vírgula: "10.000" = dez mil (não R$ 10,00) */
export const paraCentavosMilhar = (txt: string) =>
  paraCentavos(/^\s*(R\$)?\s*\d{1,3}(\.\d{3})+\s*$/.test(txt) ? txt.replace(/\./g, "") : txt);

/** Comissão do vendedor sobre o pedido da fábrica (%). Vale para os próximos pedidos. */
export const COMISSAO_PCT = 5;
export const comissaoDe = (valorCentavos: number) => Math.round((valorCentavos * COMISSAO_PCT) / 100);

export const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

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
