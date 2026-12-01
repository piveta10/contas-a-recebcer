-- Migração 002: observação do pedido (rodar 1x no SQL Editor do Neon, branch main / neondb)
ALTER TABLE contas ADD COLUMN IF NOT EXISTS observacao TEXT;
