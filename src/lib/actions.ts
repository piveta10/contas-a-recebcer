"use server";

import bcrypt from "bcryptjs";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  db,
  clientes,
  contaItens,
  contas,
  gastos,
  pagamentos,
  pedidosFabrica,
  solicitacoes,
  tintas,
  usuarios,
  type DadosEdicao,
  type TipoSolicitacao,
} from "@/db";
import { criarSessao, encerrarSessao, exigirAdmin, exigirUsuario } from "./auth";
import { COMISSAO_PCT, comissaoDe, hoje, paraCentavos, reais } from "./format";

export type Estado = { erro?: string; ok?: string } | undefined;

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(fd.get(k)) || 0;

/** Erro de "valor duplicado" do Postgres (pode vir embrulhado pelo Drizzle) */
function duplicado(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

function atualizarTelas() {
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- login

export async function entrar(_: Estado, fd: FormData): Promise<Estado> {
  const login = txt(fd, "login").toLowerCase();
  const senha = String(fd.get("senha") ?? "");
  let u: typeof usuarios.$inferSelect | undefined;
  try {
    [u] = await db().select().from(usuarios).where(eq(usuarios.login, login)).limit(1);
  } catch (e) {
    console.error("[login] falha no banco:", e);
    const msg = String((e as { cause?: unknown })?.cause ?? e);
    if (/does not exist/i.test(msg)) return { erro: "Tabelas não encontradas no banco. Rode o db/schema.sql no Neon." };
    if (/DATABASE_URL/.test(msg)) return { erro: "DATABASE_URL não configurada na Vercel." };
    return { erro: "Falha ao conectar no banco de dados. Verifique a DATABASE_URL na Vercel." };
  }
  if (!u || !u.ativo || !(await bcrypt.compare(senha, u.senhaHash))) {
    return { erro: "Usuário ou senha inválidos." };
  }
  await criarSessao(u.id);
  redirect(u.trocarSenha ? "/senha" : "/");
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}

export async function trocarSenha(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirUsuario({ permitirTrocaPendente: true });
  const nova = String(fd.get("nova") ?? "");
  if (nova.length < 6) return { erro: "A senha precisa ter pelo menos 6 caracteres." };
  if (nova !== String(fd.get("confirma") ?? "")) return { erro: "As senhas não conferem." };
  if (nova.toLowerCase() === "admin" || nova === u.login) return { erro: "Escolha uma senha diferente do usuário." };
  await db()
    .update(usuarios)
    .set({ senhaHash: await bcrypt.hash(nova, 10), trocarSenha: false })
    .where(eq(usuarios.id, u.id));
  redirect("/");
}

// ---------------------------------------------------------------- contas

type ContaLida = { erro: string } | DadosEdicao;

/** Lê e valida o formulário de conta. Nome/código vêm do cadastro; o valor pode ser ajustado. */
async function lerConta(fd: FormData): Promise<ContaLida> {
  const clienteId = num(fd, "clienteId");
  const vencimento = txt(fd, "vencimento");
  if (!clienteId) return { erro: "Escolha o cliente." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(vencimento)) return { erro: "Informe a data de vencimento." };
  const observacao = txt(fd, "observacao").slice(0, 300) || null;

  let brutos: { tintaId: number; qtd: string; valor: string }[];
  try {
    brutos = JSON.parse(String(fd.get("itens") ?? "[]"));
  } catch {
    return { erro: "Itens inválidos." };
  }
  brutos = brutos.filter((i) => i && i.tintaId);
  if (!brutos.length) return { erro: "Adicione pelo menos uma tinta." };

  const [cli] = await db().select({ id: clientes.id }).from(clientes).where(eq(clientes.id, clienteId)).limit(1);
  if (!cli) return { erro: "Cliente não encontrado." };

  const cad = await db()
    .select()
    .from(tintas)
    .where(inArray(tintas.id, brutos.map((b) => Number(b.tintaId))));

  const itens: DadosEdicao["itens"] = [];
  for (const b of brutos) {
    const t = cad.find((x) => x.id === Number(b.tintaId));
    if (!t) return { erro: "Tinta não encontrada no cadastro." };
    const valor = paraCentavos(String(b.valor));
    if (valor === null || valor === 0) return { erro: `Valor inválido para ${t.codigo}.` };
    const quantidade = Number(String(b.qtd ?? "1").trim());
    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 9999) {
      return { erro: `Quantidade inválida para ${t.codigo}.` };
    }
    // custo guardado no dia da venda: mudar o custo depois não altera o lucro deste pedido
    itens.push({ tintaId: t.id, codigo: t.codigo, nome: t.nome, quantidade, valorCentavos: valor, custoCentavos: t.custoCentavos ?? null });
  }
  return { clienteId, vencimento, observacao, itens };
}

const totalDe = (d: DadosEdicao) => d.itens.reduce((s, i) => s + (i.quantidade ?? 1) * i.valorCentavos, 0);
const linhasItens = (d: DadosEdicao, contaId: number) =>
  d.itens.map((i) => ({ ...i, quantidade: i.quantidade ?? 1, custoCentavos: i.custoCentavos ?? null, contaId }));

/** Quanto já foi pago (soma dos pagamentos parciais) */
async function somaPaga(contaId: number) {
  const [r] = await db()
    .select({ n: sql<number>`coalesce(sum(${pagamentos.valorCentavos}), 0)::int` })
    .from(pagamentos)
    .where(eq(pagamentos.contaId, contaId));
  return Number(r?.n ?? 0);
}

/** Marca a conta como paga se os pagamentos já cobrem o total (roda no fim do batch). */
const quitarSePago = (contaId: number, userId: number, agora: Date) =>
  db()
    .update(contas)
    .set({ status: "paga", fechadoPor: userId, fechadoEm: agora })
    .where(
      and(
        eq(contas.id, contaId),
        eq(contas.status, "aberta"),
        sql`${contas.totalCentavos} <= (select coalesce(sum(valor_centavos), 0) from pagamentos where conta_id = ${contaId})`,
      ),
    );

/** Comandos que aplicam uma edição (rodados juntos num db().batch = transação). */
function comandosEdicao(contaId: number, d: DadosEdicao, userId: number) {
  return [
    db()
      .update(contas)
      .set({
        clienteId: d.clienteId,
        vencimento: d.vencimento,
        totalCentavos: totalDe(d),
        ...(d.observacao !== undefined ? { observacao: d.observacao } : {}),
      })
      .where(eq(contas.id, contaId)),
    db().delete(contaItens).where(eq(contaItens.contaId, contaId)),
    db().insert(contaItens).values(linhasItens(d, contaId)),
    // se o novo total ficou igual ao que já foi pago, a conta fica quitada
    quitarSePago(contaId, userId, new Date()),
  ] as const;
}

export async function salvarConta(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirUsuario();
  const d = await lerConta(fd);
  if ("erro" in d) return d;
  const contaId = num(fd, "contaId");

  // Nova conta: qualquer usuário lança direto
  if (!contaId) {
    // reserva o número da conta e grava conta + itens juntos (tudo ou nada)
    const r = await db().execute<{ id: number }>(sql`select nextval('contas_id_seq')::int as id`);
    const id = Number(r.rows[0].id);
    await db().batch([
      db().insert(contas).values({
        id,
        clienteId: d.clienteId,
        vencimento: d.vencimento,
        observacao: d.observacao ?? null,
        totalCentavos: totalDe(d),
        criadoPor: u.id,
      }),
      db().insert(contaItens).values(linhasItens(d, id)),
    ]);
    atualizarTelas();
    redirect(`/contas/${id}?novo=1`); // tela "Pedido salvo" com o envio pelo WhatsApp
  }

  // Edição
  const [c] = await db().select().from(contas).where(eq(contas.id, contaId)).limit(1);
  if (!c || c.status !== "aberta") return { erro: "Só contas em aberto podem ser editadas." };
  const pago = await somaPaga(contaId);
  if (totalDe(d) < pago) return { erro: `O novo total não pode ser menor que o já recebido (${reais(pago)}).` };

  if (u.papel === "admin") {
    await db().batch(comandosEdicao(contaId, d, u.id));
  } else {
    try {
      await db().insert(solicitacoes).values({ contaId, tipo: "edicao", dados: d, solicitadoPor: u.id });
    } catch (e) {
      if (duplicado(e)) return { erro: "Esta conta já tem um pedido aguardando o admin." };
      throw e;
    }
  }
  atualizarTelas();
  redirect(`/contas/${contaId}`);
}

/** Baixa (recebido) ou exclusão: admin executa; operador gera pedido. */
async function baixarOuExcluir(tipo: "baixa" | "exclusao", fd: FormData) {
  const u = await exigirUsuario();
  const contaId = num(fd, "contaId");
  const motivo = txt(fd, "motivo") || null;
  const [c] = await db().select().from(contas).where(eq(contas.id, contaId)).limit(1);
  if (!c || c.status !== "aberta") redirect(`/contas/${contaId}`);

  if (u.papel === "admin") {
    const agora = new Date();
    await db().batch([
      db()
        .update(contas)
        .set({ status: tipo === "baixa" ? "paga" : "cancelada", fechadoPor: u.id, fechadoEm: agora })
        .where(and(eq(contas.id, contaId), eq(contas.status, "aberta"))),
      // pedido pendente desta conta fica resolvido junto
      db()
        .update(solicitacoes)
        .set({ status: "aprovada", decididoPor: u.id, decididoEm: agora })
        .where(and(eq(solicitacoes.contaId, contaId), eq(solicitacoes.status, "pendente"), eq(solicitacoes.tipo, tipo))),
      db()
        .update(solicitacoes)
        .set({ status: "recusada", decididoPor: u.id, decididoEm: agora })
        .where(and(eq(solicitacoes.contaId, contaId), eq(solicitacoes.status, "pendente"), ne(solicitacoes.tipo, tipo))),
    ]);
    atualizarTelas();
    redirect(tipo === "baixa" ? `/contas/${contaId}` : "/");
  }

  try {
    await db().insert(solicitacoes).values({ contaId, tipo, motivo, solicitadoPor: u.id });
  } catch (e) {
    if (!duplicado(e)) throw e;
  }
  atualizarTelas();
  redirect(`/contas/${contaId}`);
}

export async function excluirConta(fd: FormData) {
  await baixarOuExcluir("exclusao", fd);
}

/**
 * Pagamento parcial ou total ("tudo" = o que falta).
 * Admin grava na hora; operador gera um pedido para o admin aprovar.
 * Quando a soma dos pagamentos chega ao total, a conta fica paga.
 */
export async function receberPagamento(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirUsuario();
  const contaId = num(fd, "contaId");
  const [c] = await db().select().from(contas).where(eq(contas.id, contaId)).limit(1);
  if (!c || c.status !== "aberta") return { erro: "Só contas em aberto podem receber pagamento." };

  const falta = c.totalCentavos - (await somaPaga(contaId));
  if (falta <= 0) return { erro: "Esta conta já está totalmente paga." };
  const valor = txt(fd, "modo") === "tudo" ? falta : paraCentavos(txt(fd, "valor"));
  if (!valor) return { erro: "Informe o valor recebido." };
  if (valor > falta) return { erro: `O valor não pode passar do que falta (${reais(falta)}).` };

  const pagoEm = txt(fd, "pagoEm");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pagoEm)) return { erro: "Informe a data do recebimento." };
  if (pagoEm > hoje()) return { erro: "A data do recebimento não pode ser no futuro." };

  if (u.papel === "admin") {
    await db().batch([
      db().insert(pagamentos).values({ contaId, valorCentavos: valor, pagoEm, lancadoPor: u.id }),
      quitarSePago(contaId, u.id, new Date()),
    ]);
  } else {
    try {
      await db().insert(solicitacoes).values({ contaId, tipo: "pagamento", valorCentavos: valor, pagoEm, solicitadoPor: u.id });
    } catch (e) {
      if (duplicado(e)) return { erro: "Esta conta já tem um pedido aguardando o admin." };
      throw e;
    }
  }
  atualizarTelas();
  redirect(`/contas/${contaId}`);
}

/** Operador pode desistir do próprio pedido; admin pode cancelar qualquer um. */
export async function cancelarPedido(fd: FormData) {
  const u = await exigirUsuario();
  const id = num(fd, "solicitacaoId");
  const conds = [eq(solicitacoes.id, id), eq(solicitacoes.status, "pendente")];
  if (u.papel !== "admin") conds.push(eq(solicitacoes.solicitadoPor, u.id));
  const [s] = await db()
    .update(solicitacoes)
    .set({ status: "recusada", decididoPor: u.id, decididoEm: new Date() })
    .where(and(...conds))
    .returning({ contaId: solicitacoes.contaId });
  atualizarTelas();
  redirect(s ? `/contas/${s.contaId}` : "/");
}

// ---------------------------------------------------------------- pendências (admin)

export async function decidirPedido(fd: FormData) {
  const u = await exigirAdmin();
  const id = num(fd, "solicitacaoId");
  const aprovar = txt(fd, "decisao") === "aprovar";

  const [s] = await db()
    .select()
    .from(solicitacoes)
    .where(and(eq(solicitacoes.id, id), eq(solicitacoes.status, "pendente")))
    .limit(1);
  if (s) {
    const [c] = await db().select().from(contas).where(eq(contas.id, s.contaId)).limit(1);
    const falta = c ? c.totalCentavos - (await somaPaga(s.contaId)) : 0;
    // não aplica o que ficou inválido desde o pedido (ex.: valor maior do que falta agora)
    const valido =
      s.tipo === "pagamento"
        ? !!s.valorCentavos && !!s.pagoEm && s.valorCentavos <= falta
        : s.tipo === "edicao"
          ? !!s.dados && totalDe(s.dados) >= (c ? c.totalCentavos - falta : 0)
          : true;
    const podeAplicar = aprovar && c?.status === "aberta" && valido;
    const agora = new Date();
    const marcar = db()
      .update(solicitacoes)
      .set({ status: podeAplicar ? "aprovada" : "recusada", decididoPor: u.id, decididoEm: agora })
      .where(and(eq(solicitacoes.id, id), eq(solicitacoes.status, "pendente")));
    const tipo: TipoSolicitacao = s.tipo;

    // aplica a mudança e marca o pedido juntos (tudo ou nada)
    if (podeAplicar && tipo === "edicao" && s.dados) {
      await db().batch([marcar, ...comandosEdicao(s.contaId, s.dados, u.id)]);
    } else if (podeAplicar && tipo === "pagamento" && s.valorCentavos && s.pagoEm) {
      await db().batch([
        marcar,
        db().insert(pagamentos).values({ contaId: s.contaId, valorCentavos: s.valorCentavos, pagoEm: s.pagoEm, lancadoPor: s.solicitadoPor }),
        quitarSePago(s.contaId, u.id, agora),
      ]);
    } else if (podeAplicar && tipo === "baixa" && falta > 0) {
      // pedido de baixa antigo: registra o que faltava como pagamento e quita
      await db().batch([
        marcar,
        db().insert(pagamentos).values({ contaId: s.contaId, valorCentavos: falta, pagoEm: hoje(), lancadoPor: s.solicitadoPor }),
        quitarSePago(s.contaId, u.id, agora),
      ]);
    } else if (podeAplicar && (tipo === "baixa" || tipo === "exclusao")) {
      await db().batch([
        marcar,
        db()
          .update(contas)
          .set({ status: tipo === "baixa" ? "paga" : "cancelada", fechadoPor: u.id, fechadoEm: agora })
          .where(and(eq(contas.id, s.contaId), eq(contas.status, "aberta"))),
      ]);
    } else {
      await marcar;
    }
  }
  atualizarTelas();
  redirect("/pendencias");
}

// ---------------------------------------------------------------- clientes

/** Usado pelo formulário de conta (cadastro rápido) e pela tela de clientes. */
export async function criarCliente(nome: string): Promise<{ id: number; nome: string } | { erro: string }> {
  const u = await exigirUsuario();
  nome = nome.trim().replace(/\s+/g, " ");
  if (nome.length < 2) return { erro: "Nome muito curto." };
  try {
    const [c] = await db()
      .insert(clientes)
      .values({ nome, criadoPor: u.id })
      .returning({ id: clientes.id, nome: clientes.nome });
    atualizarTelas();
    return c;
  } catch (e) {
    if (duplicado(e)) return { erro: `Já existe um cliente chamado "${nome}".` };
    throw e;
  }
}

export async function cadastrarCliente(_: Estado, fd: FormData): Promise<Estado> {
  const r = await criarCliente(txt(fd, "nome"));
  return "erro" in r ? r : { ok: `Cliente "${r.nome}" cadastrado.` };
}

export async function renomearCliente(_: Estado, fd: FormData): Promise<Estado> {
  await exigirAdmin();
  const nome = txt(fd, "nome").replace(/\s+/g, " ");
  if (nome.length < 2) return { erro: "Nome muito curto." };
  try {
    await db().update(clientes).set({ nome }).where(eq(clientes.id, num(fd, "id")));
  } catch (e) {
    if (duplicado(e)) return { erro: "Já existe um cliente com esse nome." };
    throw e;
  }
  atualizarTelas();
  return { ok: "Salvo." };
}

export async function alternarCliente(fd: FormData) {
  await exigirAdmin();
  const id = num(fd, "id");
  const [c] = await db().select().from(clientes).where(eq(clientes.id, id)).limit(1);
  if (c) await db().update(clientes).set({ ativo: !c.ativo }).where(eq(clientes.id, id));
  atualizarTelas();
}

// ---------------------------------------------------------------- tintas (admin)

export async function salvarTinta(_: Estado, fd: FormData): Promise<Estado> {
  await exigirAdmin();
  const id = num(fd, "id");
  const codigo = txt(fd, "codigo");
  const nome = txt(fd, "nome");
  const valor = paraCentavos(txt(fd, "valor"));
  const custoTxt = txt(fd, "custo");
  const custo = custoTxt ? paraCentavos(custoTxt) : null; // vazio = sem custo
  if (!codigo || !nome) return { erro: "Preencha código e nome." };
  if (valor === null) return { erro: "Valor inválido." };
  if (custoTxt && custo === null) return { erro: "Custo inválido." };
  try {
    if (id) {
      await db().update(tintas).set({ codigo, nome, valorCentavos: valor, custoCentavos: custo }).where(eq(tintas.id, id));
    } else {
      await db().insert(tintas).values({ codigo, nome, valorCentavos: valor, custoCentavos: custo });
    }
  } catch (e) {
    if (duplicado(e)) return { erro: `O código ${codigo} já existe.` };
    throw e;
  }
  atualizarTelas();
  if (id) redirect("/tintas");
  return { ok: `Tinta ${codigo} salva.` };
}

export async function alternarTinta(fd: FormData) {
  await exigirAdmin();
  const id = num(fd, "id");
  const [t] = await db().select().from(tintas).where(eq(tintas.id, id)).limit(1);
  if (t) await db().update(tintas).set({ ativa: !t.ativa }).where(eq(tintas.id, id));
  atualizarTelas();
}

// ---------------------------------------------------------------- pedidos da fábrica (admin)

/** Só data e valor. A comissão é calculada aqui e guardada no pedido. */
export async function salvarPedidoFabrica(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirAdmin();
  const data = txt(fd, "data");
  const valor = paraCentavos(txt(fd, "valor"));
  const d = new Date(data + "T12:00:00Z");
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(data) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== data) return { erro: "Informe a data do pedido." };
  if (data > hoje()) return { erro: "A data do pedido não pode ser no futuro." };
  if (!valor) return { erro: "Informe o valor do pedido." };
  if (valor > 2_000_000_000) return { erro: "Valor alto demais. Confira os números." };
  await db().insert(pedidosFabrica).values({
    data,
    valorCentavos: valor,
    comissaoPct: String(COMISSAO_PCT),
    comissaoCentavos: comissaoDe(valor),
    criadoPor: u.id,
  });
  atualizarTelas();
  redirect(`/fabrica?mes=${data.slice(0, 7)}`);
}

/** Excluir não apaga: marca como cancelado e sai das somas e do lucro. */
export async function excluirPedidoFabrica(fd: FormData) {
  const u = await exigirAdmin();
  await db()
    .update(pedidosFabrica)
    .set({ canceladoPor: u.id, canceladoEm: new Date() })
    .where(and(eq(pedidosFabrica.id, num(fd, "id")), isNull(pedidosFabrica.canceladoEm)));
  atualizarTelas();
}

// ---------------------------------------------------------------- gastos (admin)

/** Salário do motorista ou outro gasto. Entra direto no custo operacional, pela data do pagamento. */
export async function salvarGasto(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirAdmin();
  const tipo = txt(fd, "tipo");
  const descricao = txt(fd, "descricao");
  const data = txt(fd, "data");
  const valor = paraCentavos(txt(fd, "valor"));
  const d = new Date(data + "T12:00:00Z");
  if (tipo !== "salario" && tipo !== "outro") return { erro: "Escolha o que foi o gasto." };
  if (tipo === "outro" && !descricao) return { erro: "Escreva o que foi o gasto." };
  if (descricao.length > 100) return { erro: "Descrição muito longa (até 100 letras)." };
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(data) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== data) return { erro: "Informe a data do pagamento." };
  if (data > hoje()) return { erro: "A data do pagamento não pode ser no futuro." };
  if (!valor) return { erro: "Informe o valor do gasto." };
  if (valor > 2_000_000_000) return { erro: "Valor alto demais. Confira os números." };
  await db().insert(gastos).values({ tipo, descricao: tipo === "outro" ? descricao : null, data, valorCentavos: valor, criadoPor: u.id });
  atualizarTelas();
  redirect(`/gastos?mes=${data.slice(0, 7)}`);
}

/** Excluir não apaga: marca como cancelado e sai das somas e do lucro. */
export async function excluirGasto(fd: FormData) {
  const u = await exigirAdmin();
  await db()
    .update(gastos)
    .set({ canceladoPor: u.id, canceladoEm: new Date() })
    .where(and(eq(gastos.id, num(fd, "id")), isNull(gastos.canceladoEm)));
  atualizarTelas();
}

// ---------------------------------------------------------------- usuários (admin)

export async function criarUsuario(_: Estado, fd: FormData): Promise<Estado> {
  await exigirAdmin();
  const nome = txt(fd, "nome");
  const login = txt(fd, "login").toLowerCase();
  const senha = String(fd.get("senha") ?? "");
  const tipo = txt(fd, "papel");
  const papel = tipo === "admin" || tipo === "motorista" ? tipo : "operador";
  if (!nome || !/^[a-z0-9._-]{3,30}$/.test(login)) return { erro: "Nome obrigatório; usuário com 3 a 30 letras/números, sem espaço." };
  if (senha.length < 6) return { erro: "Senha inicial com pelo menos 6 caracteres." };
  try {
    await db()
      .insert(usuarios)
      .values({ nome, login, senhaHash: await bcrypt.hash(senha, 10), papel, trocarSenha: true });
  } catch (e) {
    if (duplicado(e)) return { erro: `O usuário "${login}" já existe.` };
    throw e;
  }
  atualizarTelas();
  return { ok: `Usuário ${login} criado. Ele troca a senha no primeiro acesso.` };
}

export async function alternarUsuario(fd: FormData) {
  const admin = await exigirAdmin();
  const id = num(fd, "id");
  if (id === admin.id) return; // não desativa a si mesmo
  const [u] = await db().select().from(usuarios).where(eq(usuarios.id, id)).limit(1);
  if (u) await db().update(usuarios).set({ ativo: !u.ativo }).where(eq(usuarios.id, id));
  atualizarTelas();
}

export async function resetarSenha(_: Estado, fd: FormData): Promise<Estado> {
  await exigirAdmin();
  const senha = String(fd.get("senha") ?? "");
  if (senha.length < 6) return { erro: "Senha com pelo menos 6 caracteres." };
  await db()
    .update(usuarios)
    .set({ senhaHash: await bcrypt.hash(senha, 10), trocarSenha: true })
    .where(eq(usuarios.id, num(fd, "id")));
  return { ok: "Senha redefinida. O usuário troca no próximo acesso." };
}
