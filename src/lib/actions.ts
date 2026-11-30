"use server";

import bcrypt from "bcryptjs";
import { and, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  db,
  clientes,
  contaItens,
  contas,
  solicitacoes,
  tintas,
  usuarios,
  type DadosEdicao,
  type TipoSolicitacao,
} from "@/db";
import { criarSessao, encerrarSessao, exigirAdmin, exigirUsuario } from "./auth";
import { paraCentavos } from "./format";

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
  const [u] = await db().select().from(usuarios).where(eq(usuarios.login, login)).limit(1);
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

  let brutos: { tintaId: number; valor: string }[];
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
    itens.push({ tintaId: t.id, codigo: t.codigo, nome: t.nome, valorCentavos: valor });
  }
  return { clienteId, vencimento, itens };
}

const totalDe = (d: DadosEdicao) => d.itens.reduce((s, i) => s + i.valorCentavos, 0);

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

async function aplicarEdicao(tx: Tx, contaId: number, d: DadosEdicao) {
  await tx
    .update(contas)
    .set({ clienteId: d.clienteId, vencimento: d.vencimento, totalCentavos: totalDe(d) })
    .where(eq(contas.id, contaId));
  await tx.delete(contaItens).where(eq(contaItens.contaId, contaId));
  await tx.insert(contaItens).values(d.itens.map((i) => ({ ...i, contaId })));
}

export async function salvarConta(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirUsuario();
  const d = await lerConta(fd);
  if ("erro" in d) return d;
  const contaId = num(fd, "contaId");

  // Nova conta: qualquer usuário lança direto
  if (!contaId) {
    await db().transaction(async (tx) => {
      const [c] = await tx
        .insert(contas)
        .values({ clienteId: d.clienteId, vencimento: d.vencimento, totalCentavos: totalDe(d), criadoPor: u.id })
        .returning({ id: contas.id });
      await tx.insert(contaItens).values(d.itens.map((i) => ({ ...i, contaId: c.id })));
    });
    atualizarTelas();
    redirect("/");
  }

  // Edição
  const [c] = await db().select().from(contas).where(eq(contas.id, contaId)).limit(1);
  if (!c || c.status !== "aberta") return { erro: "Só contas em aberto podem ser editadas." };

  if (u.papel === "admin") {
    await db().transaction((tx) => aplicarEdicao(tx, contaId, d));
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
    await db().transaction(async (tx) => {
      await tx
        .update(contas)
        .set({ status: tipo === "baixa" ? "paga" : "cancelada", fechadoPor: u.id, fechadoEm: new Date() })
        .where(and(eq(contas.id, contaId), eq(contas.status, "aberta")));
      // pedido pendente desta conta fica resolvido junto
      await tx
        .update(solicitacoes)
        .set({ status: "aprovada", decididoPor: u.id, decididoEm: new Date() })
        .where(and(eq(solicitacoes.contaId, contaId), eq(solicitacoes.status, "pendente"), eq(solicitacoes.tipo, tipo)));
      await tx
        .update(solicitacoes)
        .set({ status: "recusada", decididoPor: u.id, decididoEm: new Date() })
        .where(and(eq(solicitacoes.contaId, contaId), eq(solicitacoes.status, "pendente"), ne(solicitacoes.tipo, tipo)));
    });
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

export async function darBaixa(fd: FormData) {
  await baixarOuExcluir("baixa", fd);
}
export async function excluirConta(fd: FormData) {
  await baixarOuExcluir("exclusao", fd);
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

  await db().transaction(async (tx) => {
    const [s] = await tx
      .select()
      .from(solicitacoes)
      .where(and(eq(solicitacoes.id, id), eq(solicitacoes.status, "pendente")))
      .for("update")
      .limit(1);
    if (!s) return;
    const [c] = await tx.select().from(contas).where(eq(contas.id, s.contaId)).limit(1);
    const podeAplicar = aprovar && c?.status === "aberta";

    if (podeAplicar) {
      const tipo: TipoSolicitacao = s.tipo;
      if (tipo === "edicao" && s.dados) {
        await aplicarEdicao(tx, s.contaId, s.dados);
      } else if (tipo === "baixa" || tipo === "exclusao") {
        await tx
          .update(contas)
          .set({ status: tipo === "baixa" ? "paga" : "cancelada", fechadoPor: u.id, fechadoEm: new Date() })
          .where(eq(contas.id, s.contaId));
      }
    }
    await tx
      .update(solicitacoes)
      .set({ status: podeAplicar ? "aprovada" : "recusada", decididoPor: u.id, decididoEm: new Date() })
      .where(eq(solicitacoes.id, id));
  });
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
  if (!codigo || !nome) return { erro: "Preencha código e nome." };
  if (valor === null) return { erro: "Valor inválido." };
  try {
    if (id) {
      await db().update(tintas).set({ codigo, nome, valorCentavos: valor }).where(eq(tintas.id, id));
    } else {
      await db().insert(tintas).values({ codigo, nome, valorCentavos: valor });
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

// ---------------------------------------------------------------- usuários (admin)

export async function criarUsuario(_: Estado, fd: FormData): Promise<Estado> {
  await exigirAdmin();
  const nome = txt(fd, "nome");
  const login = txt(fd, "login").toLowerCase();
  const senha = String(fd.get("senha") ?? "");
  const papel = txt(fd, "papel") === "admin" ? "admin" : "operador";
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
