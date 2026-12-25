-- Boutique de modèles. Additif : ne touche ni `prestations`, ni `commandes`, ni les comptes.
CREATE TABLE "modeles" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "titre" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "appareil" TEXT NOT NULL DEFAULT 'ordinateur',
  "contenu" TEXT NOT NULL DEFAULT 'complet',
  "couleur" TEXT NOT NULL DEFAULT 'pastel',
  "prixFcfa" INTEGER NOT NULL,
  "publie" BOOLEAN NOT NULL DEFAULT false,
  "ordre" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "modeles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "modeles_slug_key" ON "modeles"("slug");
CREATE INDEX "modeles_publie_ordre_idx" ON "modeles"("publie", "ordre");

CREATE TABLE "modele_fichiers" (
  "id" TEXT NOT NULL,
  "modeleId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "legende" TEXT NOT NULL DEFAULT '',
  "ordre" INTEGER NOT NULL DEFAULT 0,
  "nom" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "taille" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "modele_fichiers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "modele_fichiers_modeleId_fkey" FOREIGN KEY ("modeleId") REFERENCES "modeles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "modele_fichiers_modeleId_role_idx" ON "modele_fichiers"("modeleId", "role");

-- Le catalogue publié est public ; tout le reste (brouillons, fichiers livrables) est réservé au propriétaire.
-- Sans politique, l'API publique de Supabase exposerait les tables.
ALTER TABLE "modeles" ENABLE ROW LEVEL SECURITY;
CREATE POLICY modeles_lecture ON "modeles" FOR SELECT
  USING ("publie" = true OR current_setting('app.current_admin', true) = 'on');
CREATE POLICY modeles_ecriture ON "modeles" FOR ALL
  USING (current_setting('app.current_admin', true) = 'on')
  WITH CHECK (current_setting('app.current_admin', true) = 'on');

ALTER TABLE "modele_fichiers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY modele_fichiers_lecture ON "modele_fichiers" FOR SELECT
  USING (
    current_setting('app.current_admin', true) = 'on'
    OR ("role" = 'apercu' AND EXISTS (SELECT 1 FROM "modeles" m WHERE m."id" = "modeleId" AND m."publie" = true))
  );
CREATE POLICY modele_fichiers_ecriture ON "modele_fichiers" FOR ALL
  USING (current_setting('app.current_admin', true) = 'on')
  WITH CHECK (current_setting('app.current_admin', true) = 'on');

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nayora_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "modeles" TO nayora_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON "modele_fichiers" TO nayora_app;
  END IF;
END $$;
