-- =============================================================================
-- NAYORA — Contraintes, index partiels et Row Level Security
-- -----------------------------------------------------------------------------
-- À exécuter APRÈS `prisma migrate deploy`, avec un rôle propriétaire
-- (nayora_migrator). Idempotent : peut être rejoué sans erreur.
--
--   psql "$DIRECT_DATABASE_URL" -f prisma/constraints.sql
--
-- Rôles attendus :
--   nayora_migrator  propriétaire des tables, utilisé UNIQUEMENT par Prisma Migrate
--   nayora_app       rôle applicatif, NON propriétaire  → RLS réellement appliquée
--
-- Si l'application se connecte avec le rôle propriétaire, PostgreSQL bypasse
-- silencieusement toutes les policies ci-dessous : l'isolation serait fictive.
-- =============================================================================

-- 1. Contexte tenant ------------------------------------------------------------
-- Le client Prisma ouvre chaque transaction avec :
--   SET LOCAL app.current_org_id = '<organizationId>';
-- SET LOCAL (et non SET) est indispensable : avec un pool de connexions, un SET
-- global fuit le tenant d'une requête vers la suivante.

CREATE OR REPLACE FUNCTION app_current_org() RETURNS text
  LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT nullif(current_setting('app.current_org_id', true), '')
$$;

-- 2. Ordre des pages : unique mais différé ------------------------------------
-- Vérifié au COMMIT, pas ligne par ligne → les permutations en transaction
-- passent, les doublons restent impossibles, et aucun deadlock d'index unique.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pages_project_position_uq'
  ) THEN
    ALTER TABLE pages
      ADD CONSTRAINT pages_project_position_uq
      UNIQUE ("projectId", position)
      DEFERRABLE INITIALLY DEFERRED;
  END IF;
END $$;

-- 3. Unicités partielles ------------------------------------------------------

-- Une seule invitation PENDING par (organisation, email), historique conservé.
CREATE UNIQUE INDEX IF NOT EXISTS invitations_one_pending_per_email
  ON invitations ("organizationId", lower(email))
  WHERE status = 'PENDING';

-- Un seul brand kit par défaut par organisation.
CREATE UNIQUE INDEX IF NOT EXISTS brand_kits_one_default
  ON brand_kits ("organizationId")
  WHERE "isDefault" = true;

-- Un seul OWNER par organisation (transfert = transaction de deux UPDATE).
CREATE UNIQUE INDEX IF NOT EXISTS memberships_one_owner
  ON memberships ("organizationId")
  WHERE role = 'OWNER';

-- 4. Contraintes de domaine ---------------------------------------------------

ALTER TABLE page_elements DROP CONSTRAINT IF EXISTS page_element_normalized_bounds;
ALTER TABLE page_elements
  ADD CONSTRAINT page_element_normalized_bounds
  CHECK (
    x >= 0 AND y >= 0
    AND width > 0 AND height > 0
    AND x + width  <= 1.0001
    AND y + height <= 1.0001
    AND opacity >= 0 AND opacity <= 1
  );

ALTER TABLE ai_jobs DROP CONSTRAINT IF EXISTS ai_job_progress_range;
ALTER TABLE ai_jobs
  ADD CONSTRAINT ai_job_progress_range CHECK (progress BETWEEN 0 AND 100);

ALTER TABLE analytics_sessions DROP CONSTRAINT IF EXISTS analytics_non_negative;
ALTER TABLE analytics_sessions
  ADD CONSTRAINT analytics_non_negative
  CHECK ("durationMs" >= 0 AND "pagesViewed" >= 0);

ALTER TABLE usage_records DROP CONSTRAINT IF EXISTS usage_quantity_positive;
ALTER TABLE usage_records
  ADD CONSTRAINT usage_quantity_positive CHECK (quantity >= 0);

-- 5. Dénormalisations maintenues par la base ---------------------------------
-- Project.pageCount est lu par toutes les listes : le laisser dériver à la main
-- produit des « 12 pages » fantômes. Trigger plutôt que confiance applicative.

CREATE OR REPLACE FUNCTION sync_project_page_count() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE projects SET "pageCount" = (
      SELECT count(*) FROM pages WHERE "projectId" = OLD."projectId"
    ) WHERE id = OLD."projectId";
    RETURN OLD;
  END IF;

  UPDATE projects SET "pageCount" = (
    SELECT count(*) FROM pages WHERE "projectId" = NEW."projectId"
  ) WHERE id = NEW."projectId";

  IF TG_OP = 'UPDATE' AND OLD."projectId" <> NEW."projectId" THEN
    UPDATE projects SET "pageCount" = (
      SELECT count(*) FROM pages WHERE "projectId" = OLD."projectId"
    ) WHERE id = OLD."projectId";
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS pages_sync_project_page_count ON pages;
CREATE TRIGGER pages_sync_project_page_count
  AFTER INSERT OR DELETE OR UPDATE OF "projectId" ON pages
  FOR EACH ROW EXECUTE FUNCTION sync_project_page_count();

-- 6. Recherche plein texte (trigram) -----------------------------------------
-- « trouve-moi le projet du client Truffaut » doit fonctionner à la 3e lettre,
-- pas seulement sur un préfixe exact.

CREATE INDEX IF NOT EXISTS projects_title_trgm
  ON projects USING gin (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS assets_filename_trgm
  ON assets USING gin ("originalFilename" gin_trgm_ops);

-- 7. Row Level Security -------------------------------------------------------
-- Tables portant directement organizationId.

DO $$
DECLARE
  t text;
  org_tables text[] := ARRAY[
    'memberships', 'invitations', 'subscriptions', 'usage_records', 'api_keys',
    'brand_kits', 'projects', 'assets', 'document_analyses', 'ai_jobs',
    'qr_codes', 'comments', 'export_jobs', 'audit_logs'
  ];
BEGIN
  FOREACH t IN ARRAY org_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($f$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = app_current_org())
        WITH CHECK ("organizationId" = app_current_org())
    $f$, t);
  END LOOP;
END $$;

-- organizations : la ligne elle-même est le tenant.
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON organizations;
CREATE POLICY tenant_isolation ON organizations
  USING (id = app_current_org())
  WITH CHECK (id = app_current_org());

-- Tables enfants : isolation par jointure sur le parent.
-- Chaque politique s'appuie sur un index existant (projectId, publicationId, ...).

ALTER TABLE pages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON pages;
CREATE POLICY tenant_isolation ON pages
  USING (EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = pages."projectId" AND p."organizationId" = app_current_org()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = pages."projectId" AND p."organizationId" = app_current_org()
  ));

ALTER TABLE page_elements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON page_elements;
CREATE POLICY tenant_isolation ON page_elements
  USING (EXISTS (
    SELECT 1 FROM pages pg
    JOIN projects p ON p.id = pg."projectId"
    WHERE pg.id = page_elements."pageId" AND p."organizationId" = app_current_org()
  ));

ALTER TABLE project_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON project_versions;
CREATE POLICY tenant_isolation ON project_versions
  USING (EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = project_versions."projectId" AND p."organizationId" = app_current_org()
  ));

ALTER TABLE asset_renditions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON asset_renditions;
CREATE POLICY tenant_isolation ON asset_renditions
  USING (EXISTS (
    SELECT 1 FROM assets a
    WHERE a.id = asset_renditions."assetId" AND a."organizationId" = app_current_org()
  ));

-- Le lecteur public n'a pas de tenant : il accède par publicId via une
-- connexion dédiée lecture seule (voir note ci-dessous), jamais par ce rôle.
ALTER TABLE publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON publications;
CREATE POLICY tenant_isolation ON publications
  USING (EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = publications."projectId" AND p."organizationId" = app_current_org()
  ));

-- Analytics : écriture par le service de tracking (rôle nayora_ingest, BYPASSRLS
-- volontairement limité aux INSERT), lecture par le tenant via la publication.
ALTER TABLE analytics_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON analytics_sessions;
CREATE POLICY tenant_isolation ON analytics_sessions
  USING (EXISTS (
    SELECT 1 FROM publications pub
    JOIN projects p ON p.id = pub."projectId"
    WHERE pub.id = analytics_sessions."publicationId"
      AND p."organizationId" = app_current_org()
  ));

ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON analytics_events;
CREATE POLICY tenant_isolation ON analytics_events
  USING (EXISTS (
    SELECT 1 FROM analytics_sessions s
    JOIN publications pub ON pub.id = s."publicationId"
    JOIN projects p ON p.id = pub."projectId"
    WHERE s.id = analytics_events."sessionId"
      AND p."organizationId" = app_current_org()
  ));

-- 8. Note d'exploitation ------------------------------------------------------
-- Les politiques ci-dessus supposent que nayora_app n'est PAS propriétaire des
-- tables. Pour durcir davantage (protection aussi contre le propriétaire) :
--     ALTER TABLE projects FORCE ROW LEVEL SECURITY;
-- mais Prisma Migrate et les seeds devront alors tourner avec un rôle BYPASSRLS.
-- Choix retenu : ENABLE seulement, propriétaire distinct, seeds via
-- nayora_migrator + `SET row_security = off` explicite et audité.
