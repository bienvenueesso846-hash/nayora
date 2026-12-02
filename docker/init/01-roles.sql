-- Rôle applicatif distinct du propriétaire des tables.
-- Sans cette séparation, PostgreSQL ignore purement et simplement la RLS :
-- les policies de prisma/constraints.sql deviendraient décoratives.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nayora_app') THEN
    CREATE ROLE nayora_app LOGIN PASSWORD 'change-me';
  END IF;
END $$;

GRANT CONNECT ON DATABASE nayora TO nayora_app;
GRANT USAGE ON SCHEMA public TO nayora_app;

-- Droits par défaut pour les tables créées ensuite par les migrations.
ALTER DEFAULT PRIVILEGES FOR ROLE nayora_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO nayora_app;

ALTER DEFAULT PRIVILEGES FOR ROLE nayora_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO nayora_app;

-- Le service de tracking écrit des événements sans connaître le tenant.
-- Il ne doit jamais pouvoir lire les projets.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nayora_ingest') THEN
    CREATE ROLE nayora_ingest LOGIN PASSWORD 'change-me';
  END IF;
END $$;

GRANT CONNECT ON DATABASE nayora TO nayora_ingest;
GRANT USAGE ON SCHEMA public TO nayora_ingest;
