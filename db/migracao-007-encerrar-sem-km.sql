-- Migração 007: o admin pode encerrar um dia sem km (o km final vem do próximo início).
-- Rodar 1x no SQL Editor do Neon (branch main / neondb), ANTES de subir o código.
-- Só troca uma regra da tabela jornadas. Nenhum dado é alterado ou apagado.

BEGIN;

-- Tira a regra antiga "finalizado só com km final" (o nome dela foi dado pelo banco, por isso a busca)
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'jornadas'::regclass AND contype = 'c'
             AND pg_get_constraintdef(oid) LIKE '%(finalizado_em IS NULL) = (km_final IS NULL)%'
  LOOP
    EXECUTE format('ALTER TABLE jornadas DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

-- Regra nova: km final só em dia finalizado (dia finalizado pode ficar sem km = "aguardando km")
ALTER TABLE jornadas DROP CONSTRAINT IF EXISTS jornadas_km_final_so_finalizado;
ALTER TABLE jornadas ADD CONSTRAINT jornadas_km_final_so_finalizado CHECK (km_final IS NULL OR finalizado_em IS NOT NULL);

COMMIT;
