-- Migração 008: gastos lançados pelo admin (salário do motorista e outros), que entram no custo operacional.
-- Rodar 1x no SQL Editor do Neon (branch main / neondb), ANTES de subir o código.
-- Só ACRESCENTA uma tabela nova. Nenhum dado existente é alterado ou apagado.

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
