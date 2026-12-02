import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, lt, lte, ne, sql, type SQL } from "drizzle-orm";
import { db, contas, contaItens, clientes, solicitacoes, tintas, usuarios } from "@/db";
import { hoje } from "./format";

export type FiltroStatus = "aberta" | "vencida" | "paga" | "cancelada" | "todas";

export type ContaLista = Awaited<ReturnType<typeof listarContas>>[number];

export async function listarContas(f: { status?: FiltroStatus; cliente?: string; de?: string; ate?: string } = {}) {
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
  if (f.de) conds.push(gte(contas.vencimento, f.de));
  if (f.ate) conds.push(lte(contas.vencimento, f.ate));

  const linhas = await db()
    .select({
      id: contas.id,
      vencimento: contas.vencimento,
      totalCentavos: contas.totalCentavos,
      status: contas.status,
      clienteNome: clientes.nome,
    })
    .from(contas)
    .innerJoin(clientes, eq(clientes.id, contas.clienteId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(contas.vencimento), asc(contas.id));

  if (!linhas.length) return [];
  const ids = linhas.map((l) => l.id);
  const [itens, pend] = await Promise.all([
    db().select().from(contaItens).where(inArray(contaItens.contaId, ids)).orderBy(asc(contaItens.id)),
    db()
      .select({ contaId: solicitacoes.contaId, tipo: solicitacoes.tipo })
      .from(solicitacoes)
      .where(and(inArray(solicitacoes.contaId, ids), eq(solicitacoes.status, "pendente"))),
  ]);
  return linhas.map((l) => ({
    ...l,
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
  const [itens, [pend], criador, fechador] = await Promise.all([
    db().select().from(contaItens).where(eq(contaItens.contaId, id)).orderBy(asc(contaItens.id)),
    db()
      .select({ s: solicitacoes, por: usuarios.nome })
      .from(solicitacoes)
      .innerJoin(usuarios, eq(usuarios.id, solicitacoes.solicitadoPor))
      .where(and(eq(solicitacoes.contaId, id), eq(solicitacoes.status, "pendente")))
      .limit(1),
    nomeUsuario(c.conta.criadoPor),
    nomeUsuario(c.conta.fechadoPor),
  ]);
  return { ...c.conta, clienteNome: c.clienteNome, itens, pendente: pend ?? null, criador, fechador };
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
  return linhas.map((l) => ({
    ...l,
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
 * recebido = pedidos que receberam baixa no período
 * Itens sem custo guardado ficam fora da conta e são somados à parte.
 */
export async function calcularLucro(base: BaseLucro, de: string, ate: string) {
  const dia = base === "vendido"
    ? sql`(${contas.criadoEm} AT TIME ZONE 'America/Sao_Paulo')::date`
    : sql`(${contas.fechadoEm} AT TIME ZONE 'America/Sao_Paulo')::date`;
  const status = base === "vendido" ? ne(contas.status, "cancelada") : eq(contas.status, "paga");

  const linhas = await db()
    .select({
      contaId: contas.id,
      codigo: contaItens.codigo,
      nome: contaItens.nome,
      quantidade: contaItens.quantidade,
      valor: contaItens.valorCentavos,
      custo: contaItens.custoCentavos,
    })
    .from(contaItens)
    .innerJoin(contas, eq(contas.id, contaItens.contaId))
    .where(and(status, sql`${dia} BETWEEN ${de}::date AND ${ate}::date`));

  let vendas = 0, custo = 0, semCustoValor = 0, semCustoItens = 0;
  const porTinta = new Map<string, { codigo: string; nome: string; qtd: number; lucro: number }>();
  for (const l of linhas) {
    const venda = l.quantidade * l.valor;
    if (l.custo === null) {
      semCustoValor += venda;
      semCustoItens += 1;
      continue;
    }
    const c = l.quantidade * l.custo;
    vendas += venda;
    custo += c;
    const t = porTinta.get(l.codigo) ?? { codigo: l.codigo, nome: l.nome, qtd: 0, lucro: 0 };
    t.qtd += l.quantidade;
    t.lucro += venda - c;
    porTinta.set(l.codigo, t);
  }
  return {
    pedidos: new Set(linhas.map((l) => l.contaId)).size,
    vendas,
    custo,
    lucro: vendas - custo,
    semCustoValor,
    semCustoItens,
    porTinta: [...porTinta.values()].sort((a, b) => b.lucro - a.lucro),
  };
}
