import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lt, lte, ne, sql, type SQL } from "drizzle-orm";
import { db, contas, contaItens, clientes, gastos, pagamentos, pedidosFabrica, solicitacoes, tintas, usuarios } from "@/db";
import { hoje } from "./format";
import { custoOperacional } from "./veiculos";

/** Soma paga por conta (pagamentos parciais) */
async function somasPagas(ids: number[]) {
  if (!ids.length) return new Map<number, number>();
  const r = await db()
    .select({ contaId: pagamentos.contaId, n: sql<number>`sum(${pagamentos.valorCentavos})::int` })
    .from(pagamentos)
    .where(inArray(pagamentos.contaId, ids))
    .groupBy(pagamentos.contaId);
  return new Map(r.map((x) => [x.contaId, Number(x.n)]));
}

export type FiltroStatus = "aberta" | "vencida" | "paga" | "cancelada" | "todas";

export type ContaLista = Awaited<ReturnType<typeof listarContas>>[number];

export async function listarContas(f: { status?: FiltroStatus; cliente?: string; clienteId?: number; de?: string; ate?: string } = {}) {
  const conds: SQL[] = [];
  const status = f.status ?? "aberta";
  if (status === "vencida") {
    conds.push(eq(contas.status, "aberta"), lt(contas.vencimento, hoje()));
  } else if (status !== "todas") {
    conds.push(eq(contas.status, status));
  }
  if (f.cliente?.trim()) {
    const termo = f.cliente.trim().replace(/[\\%_]/g, (c) => "\\" + c);
    conds.push(ilike(clientes.nome, `%${termo}%`));
  }
  if (f.clienteId) conds.push(eq(contas.clienteId, f.clienteId));
  if (f.de) conds.push(gte(contas.vencimento, f.de));
  if (f.ate) conds.push(lte(contas.vencimento, f.ate));

  const linhas = await db()
    .select({
      id: contas.id,
      vencimento: contas.vencimento,
      totalCentavos: contas.totalCentavos,
      status: contas.status,
      clienteId: contas.clienteId,
      clienteNome: clientes.nome,
    })
    .from(contas)
    .innerJoin(clientes, eq(clientes.id, contas.clienteId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(contas.vencimento), asc(contas.id));

  if (!linhas.length) return [];
  const ids = linhas.map((l) => l.id);
  const [itens, pend, pagos] = await Promise.all([
    db().select().from(contaItens).where(inArray(contaItens.contaId, ids)).orderBy(asc(contaItens.id)),
    db()
      .select({ contaId: solicitacoes.contaId, tipo: solicitacoes.tipo })
      .from(solicitacoes)
      .where(and(inArray(solicitacoes.contaId, ids), eq(solicitacoes.status, "pendente"))),
    somasPagas(ids),
  ]);
  return linhas.map((l) => ({
    ...l,
    /** já recebido em pagamentos parciais */
    pagoCentavos: pagos.get(l.id) ?? 0,
    /** em aberto: o que falta receber; paga/excluída: o total */
    saldoCentavos: l.status === "aberta" ? l.totalCentavos - (pagos.get(l.id) ?? 0) : l.totalCentavos,
    itens: itens.filter((i) => i.contaId === l.id),
    pendente: pend.find((p) => p.contaId === l.id)?.tipo ?? null,
  }));
}

async function nomeUsuario(id: number | null) {
  if (!id) return null;
  const [u] = await db().select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, id)).limit(1);
  return u?.nome ?? null;
}

export async function detalheConta(id: number) {
  const [c] = await db()
    .select({ conta: contas, clienteNome: clientes.nome })
    .from(contas)
    .innerJoin(clientes, eq(clientes.id, contas.clienteId))
    .where(eq(contas.id, id))
    .limit(1);
  if (!c) return null;
  const [itens, [pend], criador, fechador, pags] = await Promise.all([
    db().select().from(contaItens).where(eq(contaItens.contaId, id)).orderBy(asc(contaItens.id)),
    db()
      .select({ s: solicitacoes, por: usuarios.nome })
      .from(solicitacoes)
      .innerJoin(usuarios, eq(usuarios.id, solicitacoes.solicitadoPor))
      .where(and(eq(solicitacoes.contaId, id), eq(solicitacoes.status, "pendente")))
      .limit(1),
    nomeUsuario(c.conta.criadoPor),
    nomeUsuario(c.conta.fechadoPor),
    db()
      .select({ p: pagamentos, por: usuarios.nome })
      .from(pagamentos)
      .innerJoin(usuarios, eq(usuarios.id, pagamentos.lancadoPor))
      .where(eq(pagamentos.contaId, id))
      .orderBy(asc(pagamentos.pagoEm), asc(pagamentos.id)),
  ]);
  const pagoCentavos = pags.reduce((s, x) => s + x.p.valorCentavos, 0);
  return {
    ...c.conta,
    clienteNome: c.clienteNome,
    itens,
    pendente: pend ?? null,
    criador,
    fechador,
    pagamentos: pags,
    pagoCentavos,
    faltaCentavos: Math.max(0, c.conta.totalCentavos - pagoCentavos),
  };
}

export async function nomeCliente(id: number) {
  const [c] = await db().select({ nome: clientes.nome }).from(clientes).where(eq(clientes.id, id)).limit(1);
  return c?.nome ?? null;
}

/** O cliente tem outro pedido em aberto além deste? (decide para onde o "voltar" leva) */
export async function temOutroAberto(clienteId: number, contaId: number) {
  const [c] = await db()
    .select({ id: contas.id })
    .from(contas)
    .where(and(eq(contas.clienteId, clienteId), eq(contas.status, "aberta"), ne(contas.id, contaId)))
    .limit(1);
  return !!c;
}

export async function listarPendencias() {
  const linhas = await db()
    .select({
      s: solicitacoes,
      por: usuarios.nome,
      clienteNome: clientes.nome,
      vencimento: contas.vencimento,
      totalCentavos: contas.totalCentavos,
      clienteId: contas.clienteId,
    })
    .from(solicitacoes)
    .innerJoin(contas, eq(contas.id, solicitacoes.contaId))
    .innerJoin(clientes, eq(clientes.id, contas.clienteId))
    .innerJoin(usuarios, eq(usuarios.id, solicitacoes.solicitadoPor))
    .where(eq(solicitacoes.status, "pendente"))
    .orderBy(asc(solicitacoes.solicitadoEm));

  // nomes dos clientes citados em pedidos de edição
  const idsCli = linhas.flatMap((l) => (l.s.dados ? [l.s.dados.clienteId] : []));
  const nomes = idsCli.length
    ? await db().select({ id: clientes.id, nome: clientes.nome }).from(clientes).where(inArray(clientes.id, idsCli))
    : [];
  const idsContas = linhas.filter((l) => l.s.tipo === "edicao").map((l) => l.s.contaId);
  const itensAtuais = idsContas.length
    ? await db().select().from(contaItens).where(inArray(contaItens.contaId, idsContas)).orderBy(asc(contaItens.id))
    : [];
  const pagos = await somasPagas([...new Set(linhas.map((l) => l.s.contaId))]);
  return linhas.map((l) => ({
    ...l,
    pagoCentavos: pagos.get(l.s.contaId) ?? 0,
    novoClienteNome: l.s.dados ? nomes.find((n) => n.id === l.s.dados!.clienteId)?.nome ?? "?" : null,
    itensAtuais: itensAtuais.filter((i) => i.contaId === l.s.contaId),
  }));
}

export async function contarPendencias() {
  const [r] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(solicitacoes)
    .where(eq(solicitacoes.status, "pendente"));
  return r?.n ?? 0;
}

export const listarClientes = (todos = false) =>
  db()
    .select({ id: clientes.id, nome: clientes.nome, ativo: clientes.ativo })
    .from(clientes)
    .where(todos ? undefined : eq(clientes.ativo, true))
    .orderBy(asc(clientes.nome));

export const listarTintas = (todas = false) =>
  db()
    .select()
    .from(tintas)
    .where(todas ? undefined : eq(tintas.ativa, true))
    .orderBy(asc(tintas.codigo));

export const listarUsuarios = () =>
  db()
    .select({ id: usuarios.id, nome: usuarios.nome, login: usuarios.login, papel: usuarios.papel, ativo: usuarios.ativo })
    .from(usuarios)
    .orderBy(desc(usuarios.papel), asc(usuarios.nome));

// ---------------------------------------------------------------- lucro (só admin)

export type BaseLucro = "vendido" | "recebido";

/**
 * Lucro no período (datas AAAA-MM-DD, fuso de São Paulo).
 * vendido  = pedidos lançados no período (menos os excluídos)
 * recebido = pagamentos recebidos no período. Pagamento parcial conta a parte
 *            proporcional do pedido, na data em que foi pago. Contas pagas antes
 *            do pagamento parcial existir (sem pagamentos) contam pela data da baixa.
 * Itens sem custo guardado ficam fora da conta e são somados à parte.
 */
export async function calcularLucro(base: BaseLucro, de: string, ate: string) {
  // fração de cada pedido que entra no período (1 = pedido inteiro)
  const fracao = new Map<number, number>();
  if (base === "vendido") {
    const r = await db()
      .select({ id: contas.id })
      .from(contas)
      .where(and(ne(contas.status, "cancelada"), sql`(${contas.criadoEm} AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN ${de}::date AND ${ate}::date`));
    for (const x of r) fracao.set(x.id, 1);
  } else {
    const [pags, antigas] = await Promise.all([
      db()
        .select({ id: contas.id, total: contas.totalCentavos, pago: sql<number>`sum(${pagamentos.valorCentavos})::int` })
        .from(pagamentos)
        .innerJoin(contas, eq(contas.id, pagamentos.contaId))
        .where(and(ne(contas.status, "cancelada"), sql`${pagamentos.pagoEm} BETWEEN ${de}::date AND ${ate}::date`))
        .groupBy(contas.id, contas.totalCentavos),
      db()
        .select({ id: contas.id })
        .from(contas)
        .where(
          and(
            eq(contas.status, "paga"),
            sql`(${contas.fechadoEm} AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN ${de}::date AND ${ate}::date`,
            sql`not exists (select 1 from pagamentos p where p.conta_id = ${contas.id})`,
          ),
        ),
    ]);
    for (const x of pags) if (x.total > 0) fracao.set(x.id, Math.min(1, Number(x.pago) / x.total));
    for (const x of antigas) fracao.set(x.id, 1);
  }
  const ids = [...fracao.keys()];
  const linhas = ids.length
    ? await db()
        .select({
          contaId: contaItens.contaId,
          codigo: contaItens.codigo,
          nome: contaItens.nome,
          quantidade: contaItens.quantidade,
          valor: contaItens.valorCentavos,
          custo: contaItens.custoCentavos,
        })
        .from(contaItens)
        .where(inArray(contaItens.contaId, ids))
    : [];

  let vendas = 0, custo = 0, semCustoValor = 0, semCustoItens = 0;
  const porTinta = new Map<string, { codigo: string; nome: string; qtd: number; lucro: number }>();
  for (const l of linhas) {
    const f = fracao.get(l.contaId) ?? 0;
    const venda = l.quantidade * l.valor * f;
    if (l.custo === null) {
      semCustoValor += venda;
      semCustoItens += 1;
      continue;
    }
    const c = l.quantidade * l.custo * f;
    vendas += venda;
    custo += c;
    const t = porTinta.get(l.codigo) ?? { codigo: l.codigo, nome: l.nome, qtd: 0, lucro: 0 };
    t.qtd += l.quantidade * f;
    t.lucro += venda - c;
    porTinta.set(l.codigo, t);
  }
  // comissão dos pedidos da fábrica: conta pela data do pedido, nas duas bases
  // custo operacional: veículos (dias finalizados, pela data do dia) + gastos lançados (pela data do pagamento)
  const [{ comissao }, veiculos, { salario, outros }] = await Promise.all([
    listarPedidosFabrica({ de, ate }),
    custoOperacional(de, ate),
    listarGastosLoja({ de, ate }),
  ]);
  const operacional = veiculos + salario + outros;
  vendas = Math.round(vendas);
  custo = Math.round(custo);
  return {
    pedidos: ids.length,
    vendas,
    custo,
    comissao,
    operacional,
    /** partes do custo operacional */
    partes: { veiculos, salario, outros },
    lucro: vendas - custo - comissao - operacional,
    semCustoValor: Math.round(semCustoValor),
    semCustoItens,
    porTinta: [...porTinta.values()]
      .map((t) => ({ ...t, qtd: Math.round(t.qtd * 10) / 10, lucro: Math.round(t.lucro) }))
      .sort((a, b) => b.lucro - a.lucro),
  };
}

/** Pedidos da fábrica não excluídos, por data do pedido, com os totais (só admin). */
export async function listarPedidosFabrica(f: { de?: string; ate?: string; antesDe?: string }) {
  const conds: SQL[] = [isNull(pedidosFabrica.canceladoEm)];
  if (f.de) conds.push(gte(pedidosFabrica.data, f.de));
  if (f.ate) conds.push(lte(pedidosFabrica.data, f.ate));
  if (f.antesDe) conds.push(lt(pedidosFabrica.data, f.antesDe));
  const lista = await db()
    .select()
    .from(pedidosFabrica)
    .where(and(...conds))
    .orderBy(desc(pedidosFabrica.data), desc(pedidosFabrica.id));
  return {
    lista,
    valor: lista.reduce((s, p) => s + p.valorCentavos, 0),
    comissao: lista.reduce((s, p) => s + p.comissaoCentavos, 0),
  };
}

/** Gastos lançados pelo admin e não excluídos, por data do pagamento, com os totais (só admin). */
export async function listarGastosLoja(f: { de?: string; ate?: string; antesDe?: string }) {
  const conds: SQL[] = [isNull(gastos.canceladoEm)];
  if (f.de) conds.push(gte(gastos.data, f.de));
  if (f.ate) conds.push(lte(gastos.data, f.ate));
  if (f.antesDe) conds.push(lt(gastos.data, f.antesDe));
  const lista = await db()
    .select()
    .from(gastos)
    .where(and(...conds))
    .orderBy(desc(gastos.data), desc(gastos.id));
  const soma = (tipo: "salario" | "outro") => lista.reduce((s, g) => s + (g.tipo === tipo ? g.valorCentavos : 0), 0);
  return { lista, salario: soma("salario"), outros: soma("outro") };
}
