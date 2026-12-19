-- Prestations vendues sur le site. Additif : ne touche ni `commandes`, ni `creations`, ni les comptes.
CREATE TABLE "prestations" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "produit" TEXT NOT NULL,
  "prixFcfa" INTEGER NOT NULL,
  "statut" TEXT NOT NULL DEFAULT 'brouillon',
  "brief" JSONB NOT NULL,
  "echanges" JSONB NOT NULL DEFAULT '[]',
  "transactionIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "payeeAt" TIMESTAMP(3),
  "livreeAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "prestations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "prestations_userId_createdAt_idx" ON "prestations"("userId", "createdAt");
CREATE INDEX "prestations_statut_createdAt_idx" ON "prestations"("statut", "createdAt");

CREATE TABLE "prestation_fichiers" (
  "id" TEXT NOT NULL,
  "prestationId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "taille" INTEGER NOT NULL,
  "parts" INTEGER NOT NULL,
  "complet" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "prestation_fichiers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "prestation_fichiers_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES "prestations"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "prestation_fichiers_prestationId_role_idx" ON "prestation_fichiers"("prestationId", "role");

-- Chaque client ne voit que ses prestations ; le propriétaire (contexte posé par le serveur
-- après vérification de son adresse) voit tout. Sans politique, l'API publique de Supabase
-- exposerait les tables.
ALTER TABLE "prestations" ENABLE ROW LEVEL SECURITY;
CREATE POLICY prestations_acces ON "prestations"
  USING ("userId" = nullif(current_setting('app.current_user_id', true), '') OR current_setting('app.current_admin', true) = 'on')
  WITH CHECK ("userId" = nullif(current_setting('app.current_user_id', true), '') OR current_setting('app.current_admin', true) = 'on');

ALTER TABLE "prestation_fichiers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY prestation_fichiers_acces ON "prestation_fichiers"
  USING (
    current_setting('app.current_admin', true) = 'on'
    OR EXISTS (SELECT 1 FROM "prestations" p WHERE p."id" = "prestationId" AND p."userId" = nullif(current_setting('app.current_user_id', true), ''))
  )
  WITH CHECK (
    current_setting('app.current_admin', true) = 'on'
    OR EXISTS (SELECT 1 FROM "prestations" p WHERE p."id" = "prestationId" AND p."userId" = nullif(current_setting('app.current_user_id', true), ''))
  );

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nayora_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "prestations" TO nayora_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON "prestation_fichiers" TO nayora_app;
  END IF;
END $$;
