-- Migração 005: pedidos da fábrica e comissão do vendedor.
-- Rodar 1x no SQL Editor do Neon (branch main / neondb), ANTES de subir o código.
-- Só ACRESCENTA uma tabela nova. Nenhum dado existente é alterado ou apagado.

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
