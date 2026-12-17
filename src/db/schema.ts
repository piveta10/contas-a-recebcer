import { pgTable, serial, text, integer, boolean, timestamp, date, jsonb, numeric } from "drizzle-orm/pg-core";

// Espelha db/schema.sql (a estrutura real é criada por esse arquivo no Neon)

export const usuarios = pgTable("usuarios", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  login: text("login").notNull().unique(),
  senhaHash: text("senha_hash").notNull(),
  papel: text("papel").$type<"admin" | "operador">().notNull(),
  ativo: boolean("ativo").notNull().default(true),
  trocarSenha: boolean("trocar_senha").notNull().default(false),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
});

export const clientes = pgTable("clientes", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  ativo: boolean("ativo").notNull().default(true),
  criadoPor: integer("criado_por"),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
});

export const tintas = pgTable("tintas", {
  id: serial("id").primaryKey(),
  codigo: text("codigo").notNull().unique(),
  nome: text("nome").notNull(),
  valorCentavos: integer("valor_centavos").notNull(),
  /** custo UNITÁRIO — só o admin vê */
  custoCentavos: integer("custo_centavos"),
  ativa: boolean("ativa").notNull().default(true),
});

export type StatusConta = "aberta" | "paga" | "cancelada";

export const contas = pgTable("contas", {
  id: serial("id").primaryKey(),
  clienteId: integer("cliente_id").notNull(),
  vencimento: date("vencimento", { mode: "string" }).notNull(),
  totalCentavos: integer("total_centavos").notNull(),
  status: text("status").$type<StatusConta>().notNull().default("aberta"),
  observacao: text("observacao"),
  criadoPor: integer("criado_por").notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  fechadoPor: integer("fechado_por"),
  fechadoEm: timestamp("fechado_em", { withTimezone: true }),
});

export const contaItens = pgTable("conta_itens", {
  id: serial("id").primaryKey(),
  contaId: integer("conta_id").notNull(),
  tintaId: integer("tinta_id"),
  codigo: text("codigo").notNull(),
  nome: text("nome").notNull(),
  quantidade: integer("quantidade").notNull().default(1),
  /** valor UNITÁRIO */
  valorCentavos: integer("valor_centavos").notNull(),
  /** custo UNITÁRIO guardado no dia da venda — só o admin vê */
  custoCentavos: integer("custo_centavos"),
});

export type TipoSolicitacao = "baixa" | "exclusao" | "edicao" | "pagamento";

export type DadosEdicao = {
  clienteId: number;
  vencimento: string;
  /** opcional: pedidos de edição antigos não têm */
  observacao?: string | null;
  // quantidade opcional: pedidos antigos (antes da quantidade) valem 1
  itens: {
    tintaId: number | null;
    codigo: string;
    nome: string;
    quantidade?: number;
    valorCentavos: number;
    custoCentavos?: number | null;
  }[];
};

export const solicitacoes = pgTable("solicitacoes", {
  id: serial("id").primaryKey(),
  contaId: integer("conta_id").notNull(),
  tipo: text("tipo").$type<TipoSolicitacao>().notNull(),
  dados: jsonb("dados").$type<DadosEdicao | null>(),
  motivo: text("motivo"),
  /** pedido de pagamento: valor e data do recebimento */
  valorCentavos: integer("valor_centavos"),
  pagoEm: date("pago_em", { mode: "string" }),
  status: text("status").$type<"pendente" | "aprovada" | "recusada">().notNull().default("pendente"),
  solicitadoPor: integer("solicitado_por").notNull(),
  solicitadoEm: timestamp("solicitado_em", { withTimezone: true }).notNull().defaultNow(),
  decididoPor: integer("decidido_por"),
  decididoEm: timestamp("decidido_em", { withTimezone: true }),
});

/** Pagamentos (parciais ou total). Quando a soma chega ao total, a conta fica "paga". */
export const pagamentos = pgTable("pagamentos", {
  id: serial("id").primaryKey(),
  contaId: integer("conta_id").notNull(),
  valorCentavos: integer("valor_centavos").notNull(),
  pagoEm: date("pago_em", { mode: "string" }).notNull(),
  lancadoPor: integer("lancado_por").notNull(),
  lancadoEm: timestamp("lancado_em", { withTimezone: true }).notNull().defaultNow(),
});

/** Pedidos feitos na fábrica (só admin). A comissão do vendedor é descontada do lucro. */
export const pedidosFabrica = pgTable("pedidos_fabrica", {
  id: serial("id").primaryKey(),
  data: date("data", { mode: "string" }).notNull(),
  valorCentavos: integer("valor_centavos").notNull(),
  /** percentual usado no dia do lançamento: mudar o padrão depois não altera pedidos antigos */
  comissaoPct: numeric("comissao_pct", { precision: 5, scale: 2 }).notNull(),
  comissaoCentavos: integer("comissao_centavos").notNull(),
  criadoPor: integer("criado_por").notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  /** excluir nunca apaga: o pedido excluído fica com estes campos preenchidos */
  canceladoPor: integer("cancelado_por"),
  canceladoEm: timestamp("cancelado_em", { withTimezone: true }),
});
