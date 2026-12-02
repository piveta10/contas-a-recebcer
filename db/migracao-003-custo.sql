-- Migração 003: custo da tinta (só admin) e custo guardado em cada item vendido.
-- Rodar 1x no SQL Editor do Neon (branch main / neondb). Só ACRESCENTA campos vazios:
-- nenhum dado existente é alterado ou apagado.
ALTER TABLE tintas      ADD COLUMN IF NOT EXISTS custo_centavos INTEGER CHECK (custo_centavos >= 0);
ALTER TABLE conta_itens ADD COLUMN IF NOT EXISTS custo_centavos INTEGER;
