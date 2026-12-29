-- =============================================================
-- Fiado Tintas - estrutura do banco (Neon / Postgres)
-- Cole TUDO no "SQL Editor" do Neon e clique em "Run". Rode uma vez só.
-- =============================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id            SERIAL PRIMARY KEY,
  nome          TEXT NOT NULL,
  login         TEXT NOT NULL UNIQUE,
  senha_hash    TEXT NOT NULL,
  papel         TEXT NOT NULL CHECK (papel IN ('admin','operador','motorista')),
  ativo         BOOLEAN NOT NULL DEFAULT TRUE,
  trocar_senha  BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clientes (
  id         SERIAL PRIMARY KEY,
  nome       TEXT NOT NULL,
  ativo      BOOLEAN NOT NULL DEFAULT TRUE,
  criado_por INTEGER REFERENCES usuarios(id),
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS clientes_nome_unico ON clientes (LOWER(nome));

CREATE TABLE IF NOT EXISTS tintas (
  id             SERIAL PRIMARY KEY,
  codigo         TEXT NOT NULL UNIQUE,
  nome           TEXT NOT NULL,
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos >= 0),
  custo_centavos INTEGER CHECK (custo_centavos >= 0),  -- so admin ve
  ativa          BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS contas (
  id             SERIAL PRIMARY KEY,
  cliente_id     INTEGER NOT NULL REFERENCES clientes(id),
  vencimento     DATE NOT NULL,
  total_centavos INTEGER NOT NULL,
  status         TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','paga','cancelada')),
  observacao     TEXT,
  criado_por     INTEGER NOT NULL REFERENCES usuarios(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fechado_por    INTEGER REFERENCES usuarios(id),
  fechado_em     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS contas_status_venc ON contas (status, vencimento);

-- Cada item guarda uma COPIA do codigo/nome/valor no dia da venda
CREATE TABLE IF NOT EXISTS conta_itens (
  id             SERIAL PRIMARY KEY,
  conta_id       INTEGER NOT NULL REFERENCES contas(id) ON DELETE CASCADE,
  tinta_id       INTEGER REFERENCES tintas(id),
  codigo         TEXT NOT NULL,
  nome           TEXT NOT NULL,
  quantidade     INTEGER NOT NULL DEFAULT 1 CHECK (quantidade > 0),
  valor_centavos INTEGER NOT NULL,  -- valor UNITARIO
  custo_centavos INTEGER            -- custo UNITARIO no dia da venda (so admin)
);

-- Pedidos do operador que o admin aprova ou recusa
CREATE TABLE IF NOT EXISTS solicitacoes (
  id             SERIAL PRIMARY KEY,
  conta_id       INTEGER NOT NULL REFERENCES contas(id) ON DELETE CASCADE,
  tipo           TEXT NOT NULL CHECK (tipo IN ('baixa','exclusao','edicao','pagamento')),
  dados          JSONB,
  valor_centavos INTEGER,   -- pedido de pagamento: valor
  pago_em        DATE,      -- pedido de pagamento: data do recebimento
  motivo         TEXT,
  status         TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aprovada','recusada')),
  solicitado_por INTEGER NOT NULL REFERENCES usuarios(id),
  solicitado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decidido_por   INTEGER REFERENCES usuarios(id),
  decidido_em    TIMESTAMPTZ
);
-- Uma conta so pode ter UM pedido pendente por vez
CREATE UNIQUE INDEX IF NOT EXISTS solicitacao_pendente_unica
  ON solicitacoes (conta_id) WHERE status = 'pendente';

-- Pagamentos (parciais ou total) de cada conta. Quando a soma chega ao total, a conta fica 'paga'.
CREATE TABLE IF NOT EXISTS pagamentos (
  id             SERIAL PRIMARY KEY,
  conta_id       INTEGER NOT NULL REFERENCES contas(id) ON DELETE CASCADE,
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
  pago_em        DATE NOT NULL,
  lancado_por    INTEGER NOT NULL REFERENCES usuarios(id),
  lancado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS pagamentos_conta ON pagamentos (conta_id);

-- Pedidos feitos na fabrica (so admin). A comissao do vendedor desconta do lucro.
CREATE TABLE IF NOT EXISTS pedidos_fabrica (
  id                SERIAL PRIMARY KEY,
  data              DATE NOT NULL,
  valor_centavos    INTEGER NOT NULL CHECK (valor_centavos > 0),
  comissao_pct      NUMERIC(5,2) NOT NULL,                        -- percentual do dia do lançamento
  comissao_centavos INTEGER NOT NULL CHECK (comissao_centavos >= 0),
  criado_por        INTEGER NOT NULL REFERENCES usuarios(id),
  criado_em         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelado_por     INTEGER REFERENCES usuarios(id),              -- excluir nunca apaga: só preenche estes 2 campos
  cancelado_em      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS pedidos_fabrica_data ON pedidos_fabrica (data);

-- ---------- Veiculos, motorista e custo operacional ----------
CREATE TABLE IF NOT EXISTS veiculos (
  id         SERIAL PRIMARY KEY,
  nome       TEXT NOT NULL,
  placa      TEXT NOT NULL UNIQUE,
  ativo      BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Cada dia de trabalho com um veículo (do km inicial ao km final)
CREATE TABLE IF NOT EXISTS jornadas (
  id             SERIAL PRIMARY KEY,
  veiculo_id     INTEGER NOT NULL REFERENCES veiculos(id),
  usuario_id     INTEGER NOT NULL REFERENCES usuarios(id),
  data           DATE NOT NULL,                        -- dia em que começou
  km_inicial     INTEGER NOT NULL CHECK (km_inicial >= 0),
  km_final       INTEGER CHECK (km_final >= km_inicial),
  iniciado_em    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalizado_em  TIMESTAMPTZ,                          -- vazio = em andamento
  finalizado_por INTEGER REFERENCES usuarios(id),
  CONSTRAINT jornadas_km_final_so_finalizado CHECK (km_final IS NULL OR finalizado_em IS NOT NULL)  -- finalizado sem km = "aguardando km"
);
CREATE INDEX IF NOT EXISTS jornadas_data ON jornadas (data);
-- Um veículo só pode estar com uma pessoa, e uma pessoa só com um veículo, por vez
CREATE UNIQUE INDEX IF NOT EXISTS jornada_aberta_veiculo ON jornadas (veiculo_id) WHERE finalizado_em IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS jornada_aberta_usuario ON jornadas (usuario_id) WHERE finalizado_em IS NULL;

-- Abastecimentos e custos extras do dia
CREATE TABLE IF NOT EXISTS veiculo_gastos (
  id             SERIAL PRIMARY KEY,
  jornada_id     INTEGER NOT NULL REFERENCES jornadas(id),
  tipo           TEXT NOT NULL CHECK (tipo IN ('abastecimento','extra')),
  km             INTEGER,                              -- só abastecimento
  litros         NUMERIC(8,3),                         -- só abastecimento
  descricao      TEXT,                                 -- só custo extra
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelado_por  INTEGER REFERENCES usuarios(id),      -- excluir nunca apaga: só preenche estes 2 campos
  cancelado_em   TIMESTAMPTZ,
  CHECK (tipo = 'extra' OR (km IS NOT NULL AND litros > 0)),
  CHECK (tipo = 'abastecimento' OR descricao IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS veiculo_gastos_jornada ON veiculo_gastos (jornada_id);

-- Gastos lançados pelo admin (salário do motorista e outros). Entram no custo operacional.
CREATE TABLE IF NOT EXISTS gastos (
  id             SERIAL PRIMARY KEY,
  tipo           TEXT NOT NULL CHECK (tipo IN ('salario','outro')),
  descricao      TEXT,                                 -- só "outro"
  data           DATE NOT NULL,                        -- data do pagamento
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
  criado_por     INTEGER NOT NULL REFERENCES usuarios(id),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelado_por  INTEGER REFERENCES usuarios(id),      -- excluir nunca apaga: só preenche estes 2 campos
  cancelado_em   TIMESTAMPTZ,
  CHECK (tipo = 'salario' OR descricao IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS gastos_data ON gastos (data);

-- Usuario inicial: login "admin", senha "admin".
-- No primeiro acesso o app obriga a trocar a senha.
INSERT INTO usuarios (nome, login, senha_hash, papel, trocar_senha)
VALUES ('Administrador', 'admin', '$2b$10$8OfdTkz6T6zOeKuObFqRS.VPn5Ie5NxCwlL1hE21FCuaGAMFAB66S', 'admin', TRUE)
ON CONFLICT (login) DO NOTHING;
