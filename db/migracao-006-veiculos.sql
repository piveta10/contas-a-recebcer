-- Migração 006: veículos, motorista e custo operacional.
-- Rodar 1x no SQL Editor do Neon (branch main / neondb), ANTES de subir o código.
-- Só ACRESCENTA: 3 tabelas novas e o tipo de usuário "motorista".
-- Nenhuma conta, cliente, pagamento, tinta ou usuário existente é alterado ou apagado.

BEGIN;

-- Libera o novo tipo 'motorista' (só amplia a regra; os usuários existentes continuam iguais)
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_papel_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_papel_check CHECK (papel IN ('admin','operador','motorista'));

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
  CHECK ((finalizado_em IS NULL) = (km_final IS NULL))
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

COMMIT;
