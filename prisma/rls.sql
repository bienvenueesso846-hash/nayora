-- Row Level Security — deuxième barrière d'isolation.
--
-- L'extension Prisma filtre le `organizationId` ; la RLS garantit la même
-- chose au niveau du moteur, y compris pour une requête brute écrite demain
-- par quelqu'un qui n'aura pas lu ce fichier.
--
-- Trois chemins n'ont AUCUN contexte tenant et doivent rester fonctionnels :
--   1. le lecteur public (/v/:publicId) lit une publication LIVE sans session ;
--   2. l'ingestion analytics écrit une session sans session utilisateur ;
--   3. la résolution du contexte lui-même précède l'existence du contexte.
-- Chacun a donc sa clause explicite ci-dessous. Sans elles, `ENABLE` rendrait
-- ces routes définitivement muettes : zéro ligne, 404 partout.
--
-- Idempotent : rejouable après chaque migration.

CREATE OR REPLACE FUNCTION app_current_org() RETURNS text
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.current_org_id', true), '') $$;

-- 1. Tables portant directement organizationId --------------------------------

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'assets', 'brand_kits', 'invitations', 'api_keys',
    'document_analyses', 'ai_jobs', 'qr_codes', 'comments',
    'export_jobs', 'audit_logs', 'subscriptions', 'usage_records'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format($f$
      CREATE POLICY tenant_isolation ON %I
        USING ("organizationId" = app_current_org())
        WITH CHECK ("organizationId" = app_current_org())
    $f$, t);
  END LOOP;
END $$;

-- 2. Tables enfants : colonne dénormalisée, aucune jointure ------------------
--
-- Voir prisma/rls-denormalize.sql : `organizationId` est recopié du parent par
-- trigger. Une politique en jointure créait un cycle avec publications, que
-- PostgreSQL refuse. Ici : une égalité, et rien d'autre.

ALTER TABLE pages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON pages;
CREATE POLICY tenant_isolation ON pages
  USING ("organizationId" = app_current_org())
  WITH CHECK ("organizationId" = app_current_org());

ALTER TABLE page_elements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON page_elements;
CREATE POLICY tenant_isolation ON page_elements
  USING ("organizationId" = app_current_org())
  WITH CHECK ("organizationId" = app_current_org());

ALTER TABLE asset_renditions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON asset_renditions;
CREATE POLICY tenant_isolation ON asset_renditions
  USING (EXISTS (SELECT 1 FROM assets a
                 WHERE a.id = asset_renditions."assetId" AND a."organizationId" = app_current_org()))
  WITH CHECK (EXISTS (SELECT 1 FROM assets a
                      WHERE a.id = asset_renditions."assetId" AND a."organizationId" = app_current_org()));

-- 3. Publications : le tenant voit tout, le public voit ce qui est diffusé ----
-- Aucune sous-requête vers projects : c'est ce qui cassait le lecteur.

ALTER TABLE publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON publications;
CREATE POLICY tenant_isolation ON publications
  USING (
    "organizationId" = app_current_org()
    OR (status = 'LIVE' AND visibility IN ('PUBLIC_EMBED', 'PASSWORD'))
  )
  WITH CHECK ("organizationId" = app_current_org());

-- 4. Projets : le lecteur public doit lire le titre et la marque ---------------

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON projects;
CREATE POLICY tenant_isolation ON projects
  USING (
    "organizationId" = app_current_org()
    OR EXISTS (SELECT 1 FROM publications pub
               WHERE pub."projectId" = projects.id
                 AND pub.status = 'LIVE'
                 AND pub.visibility IN ('PUBLIC_EMBED', 'PASSWORD'))
  )
  WITH CHECK ("organizationId" = app_current_org());

-- 4 bis. Versions : le lecteur charge le snapshot de la version diffusée ------

ALTER TABLE project_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON project_versions;
CREATE POLICY tenant_isolation ON project_versions
  USING (
    "organizationId" = app_current_org()
    OR EXISTS (SELECT 1 FROM publications pub
               WHERE pub."versionId" = project_versions.id
                 AND pub.status = 'LIVE'
                 AND pub.visibility IN ('PUBLIC_EMBED', 'PASSWORD'))
  )
  WITH CHECK ("organizationId" = app_current_org());

-- 5. Analytics : lecture par le tenant, écriture par l'ingestion anonyme ------

ALTER TABLE analytics_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON analytics_sessions;
DROP POLICY IF EXISTS public_ingestion ON analytics_sessions;
CREATE POLICY tenant_isolation ON analytics_sessions
  USING (EXISTS (SELECT 1 FROM publications pub JOIN projects p ON p.id = pub."projectId"
                 WHERE pub.id = analytics_sessions."publicationId"
                   AND p."organizationId" = app_current_org()));
CREATE POLICY public_ingestion ON analytics_sessions
  FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM publications pub
                      WHERE pub.id = analytics_sessions."publicationId"
                        AND pub.status = 'LIVE'
                        AND pub.visibility IN ('PUBLIC_EMBED', 'PASSWORD')));

ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON analytics_events;
DROP POLICY IF EXISTS public_ingestion ON analytics_events;
CREATE POLICY tenant_isolation ON analytics_events
  USING (EXISTS (SELECT 1 FROM analytics_sessions s
                 JOIN publications pub ON pub.id = s."publicationId"
                 JOIN projects p ON p.id = pub."projectId"
                 WHERE s.id = analytics_events."sessionId"
                   AND p."organizationId" = app_current_org()));
CREATE POLICY public_ingestion ON analytics_events
  FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM analytics_sessions s
                      JOIN publications pub ON pub.id = s."publicationId"
                      WHERE s.id = analytics_events."sessionId"
                        AND pub.status = 'LIVE'
                        AND pub.visibility IN ('PUBLIC_EMBED', 'PASSWORD')));

-- 6. Tables volontairement hors RLS -------------------------------------------
--
-- users, accounts, sessions, authenticators, verification_tokens, notifications,
-- organizations, memberships, _prisma_migrations.
--
-- Ce sont des tables d'identité et de routage : elles doivent être lues AVANT
-- qu'un contexte tenant existe (connexion, onboarding, résolution du slug).
-- Les soumettre à `organizationId = app_current_org()` rendrait la connexion
-- impossible. Leur isolation repose sur la requête elle-même (`userId`), pas
-- sur le moteur — une limite assumée, pas un oubli.

-- 7. Force — NE PAS ACTIVER EN L'ÉTAT -----------------------------------------
--
-- Constat du 2026-12 : armer FORCE rend le studio aveugle. `asTenant()` ne pose
-- que le contexte applicatif (AsyncLocalStorage) ; il n'exécute jamais
-- `set_config('app.current_org_id')`, qui est local à une transaction. Les 15
-- sites qui l'utilisent lisent donc zéro ligne dès que la RLS filtre, et
-- l'éditeur répond 404.
--
-- Prérequis avant d'armer : refactorer ces 15 sites vers `withTenant(ctx, tx => …)`
-- afin que la requête s'exécute dans la transaction qui porte le contexte.
-- Tant que ce n'est pas fait, ce bloc reste inactif : les politiques ci-dessus
-- sont installées mais contournées, le rôle applicatif étant propriétaire.
--
-- À réactiver seulement après vérification des quatre parcours : connexion,
-- studio, éditeur, lecteur public.
--
-- Force : le propriétaire est lui aussi soumis aux politiques --------------
--
-- Sans FORCE, PostgreSQL exempte le propriétaire des tables de la RLS. Le rôle
-- applicatif étant propriétaire, `ENABLE` seul ne filtrait rien : mesuré, cinq
-- projets restaient visibles sans contexte tenant. FORCE supprime cette
-- exemption. Les migrations restent possibles (la DDL n'est pas filtrée) ; les
-- seeds et scripts d'administration doivent poser app.current_org_id.

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'projects','assets','brand_kits','invitations','api_keys','document_analyses',
    'ai_jobs','qr_codes','comments','export_jobs','audit_logs','subscriptions',
    'usage_records','pages','page_elements','asset_renditions','publications',
    'project_versions','analytics_sessions','analytics_events',
    -- `commandes` (migration 20261204170000) : portée utilisateur, pas organisation.
    -- Tous les accès passent par withUser(), qui pose app.current_user_id.
    'commandes',
    -- `prestations` et `prestation_fichiers` (migration 20261218120000) : portée utilisateur
    -- avec accès propriétaire via app.current_admin ; accès par withClient()/withProprietaire().
    'prestations','prestation_fichiers',
    -- `modeles` et `modele_fichiers` (migration 20261224200000) : catalogue public en lecture,
    -- écriture réservée au propriétaire (app.current_admin).
    'modeles','modele_fichiers'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- 8. Organizations — lecture par appartenance, écriture par le tenant ----------
--
-- Particularité : `organizations` est lue AVANT qu'un contexte existe (résolution
-- du slug à la connexion). Une politique `organizationId = app_current_org()`
-- rendrait la connexion impossible.
--
-- La politique s'appuie donc sur `app.current_user_id`, posé par `withUser()` :
-- un utilisateur ne voit que les organisations dont il est membre. La portée est
-- déterminée par `memberships`, jamais par une valeur fournie par le client.
--
-- Cette table reste HORS du bloc FORCE : le propriétaire doit pouvoir créer une
-- organisation à l'inscription, avant qu'aucun contexte n'existe.

CREATE OR REPLACE FUNCTION app_current_user() RETURNS text
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.current_user_id', true), '') $$;

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON organizations;
CREATE POLICY tenant_isolation ON organizations
  USING (
    id = app_current_org()
    OR id IN (SELECT m."organizationId" FROM memberships m WHERE m."userId" = app_current_user())
  )
  WITH CHECK (id = app_current_org() OR app_current_org() IS NULL);

-- 9. Projects — lecture pré-contexte par appartenance ---------------------------
--
-- `requireProjectAccess` reçoit un projectId et doit vérifier l'appartenance
-- avant de connaître l'organisation. La seconde branche couvre ce cas.

DROP POLICY IF EXISTS tenant_isolation ON projects;
CREATE POLICY tenant_isolation ON projects
  USING (
    "organizationId" = app_current_org()
    OR "organizationId" IN (
      SELECT m."organizationId" FROM memberships m WHERE m."userId" = app_current_user()
    )
  )
  WITH CHECK ("organizationId" = app_current_org());
