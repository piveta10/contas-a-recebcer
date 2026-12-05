-- Migração 004: pagamento parcial.
-- Rodar 1x no SQL Editor do Neon (branch main / neondb), ANTES de subir o código.
-- Só ACRESCENTA: uma tabela nova e 2 campos vazios. Nenhum dado existente é alterado ou apagado.

-- Cada pagamento (parcial ou total) recebido de uma conta
CREATE TABLE IF NOT EXISTS pagamentos (
  id             SERIAL PRIMARY KEY,
  conta_id       INTEGER NOT NULL REFERENCES contas(id) ON DELETE CASCADE,
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
  pago_em        DATE NOT NULL,
  lancado_por    INTEGER NOT NULL REFERENCES usuarios(id),
  lancado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS pagamentos_conta ON pagamentos (conta_id);

-- Pedido de pagamento feito pelo operador (o admin aprova)
ALTER TABLE solicitacoes ADD COLUMN IF NOT EXISTS valor_centavos INTEGER;
ALTER TABLE solicitacoes ADD COLUMN IF NOT EXISTS pago_em DATE;

-- Libera o novo tipo de pedido 'pagamento' (só troca a regra; os pedidos existentes continuam iguais)
ALTER TABLE solicitacoes DROP CONSTRAINT IF EXISTS solicitacoes_tipo_check;
ALTER TABLE solicitacoes ADD CONSTRAINT solicitacoes_tipo_check
  CHECK (tipo IN ('baixa','exclusao','edicao','pagamento'));
