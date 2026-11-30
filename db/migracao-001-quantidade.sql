-- Migração 001: quantidade por item (rodar 1x no SQL Editor do Neon, branch main / neondb)
-- Itens já lançados ficam com quantidade 1 (o valor deles continua o mesmo).
ALTER TABLE conta_itens
  ADD COLUMN IF NOT EXISTS quantidade INTEGER NOT NULL DEFAULT 1 CHECK (quantidade > 0);
