-- Dénormalisation du tenant dans les tables enfants.
--
-- Pourquoi : les politiques RLS écrites en jointure se bloquaient mutuellement.
-- `publications` interrogeait `projects`, et la page publique lit
-- `publication.project` — donc `projects` devait interroger `publications`.
-- PostgreSQL refuse ce cycle (« infinite recursion detected in policy »), et
-- la version non récursive revenait à laisser le lecteur public sans accès.
--
-- Une colonne `organizationId` recopiée depuis le parent supprime la jointure,
-- donc le cycle. Elle rend aussi les politiques strictement plus rapides :
-- une égalité sur un index au lieu d'un EXISTS corrélé par ligne.
--
-- Prisma ignore les colonnes qu'il ne connaît pas : aucune modification du
-- schéma client n'est nécessaire. Les triggers maintiennent la valeur à jour,
-- y compris pour les écritures existantes qui ne la fournissent pas.

-- 1. Colonnes ----------------------------------------------------------------

ALTER TABLE pages            ADD COLUMN IF NOT EXISTS "organizationId" text;
ALTER TABLE page_elements    ADD COLUMN IF NOT EXISTS "organizationId" text;
ALTER TABLE project_versions ADD COLUMN IF NOT EXISTS "organizationId" text;
ALTER TABLE publications     ADD COLUMN IF NOT EXISTS "organizationId" text;

-- 2. Reprise des lignes existantes -------------------------------------------

UPDATE pages SET "organizationId" = p."organizationId"
  FROM projects p WHERE p.id = pages."projectId" AND pages."organizationId" IS NULL;

UPDATE page_elements SET "organizationId" = p."organizationId"
  FROM pages pg JOIN projects p ON p.id = pg."projectId"
  WHERE pg.id = page_elements."pageId" AND page_elements."organizationId" IS NULL;

UPDATE project_versions SET "organizationId" = p."organizationId"
  FROM projects p WHERE p.id = project_versions."projectId" AND project_versions."organizationId" IS NULL;

UPDATE publications SET "organizationId" = p."organizationId"
  FROM projects p WHERE p.id = publications."projectId" AND publications."organizationId" IS NULL;

-- 3. Triggers de maintenance -------------------------------------------------

CREATE OR REPLACE FUNCTION app_org_from_project() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."organizationId" IS NULL THEN
    SELECT "organizationId" INTO NEW."organizationId" FROM projects WHERE id = NEW."projectId";
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION app_org_from_page() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."organizationId" IS NULL THEN
    SELECT p."organizationId" INTO NEW."organizationId"
      FROM pages pg JOIN projects p ON p.id = pg."projectId"
     WHERE pg.id = NEW."pageId";
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS set_org ON pages;
CREATE TRIGGER set_org BEFORE INSERT OR UPDATE OF "projectId" ON pages
  FOR EACH ROW EXECUTE FUNCTION app_org_from_project();

DROP TRIGGER IF EXISTS set_org ON project_versions;
CREATE TRIGGER set_org BEFORE INSERT OR UPDATE OF "projectId" ON project_versions
  FOR EACH ROW EXECUTE FUNCTION app_org_from_project();

DROP TRIGGER IF EXISTS set_org ON publications;
CREATE TRIGGER set_org BEFORE INSERT OR UPDATE OF "projectId" ON publications
  FOR EACH ROW EXECUTE FUNCTION app_org_from_project();

DROP TRIGGER IF EXISTS set_org ON page_elements;
CREATE TRIGGER set_org BEFORE INSERT OR UPDATE OF "pageId" ON page_elements
  FOR EACH ROW EXECUTE FUNCTION app_org_from_page();

CREATE INDEX IF NOT EXISTS pages_org_idx            ON pages ("organizationId");
CREATE INDEX IF NOT EXISTS page_elements_org_idx    ON page_elements ("organizationId");
CREATE INDEX IF NOT EXISTS project_versions_org_idx ON project_versions ("organizationId");
CREATE INDEX IF NOT EXISTS publications_org_idx     ON publications ("organizationId");
