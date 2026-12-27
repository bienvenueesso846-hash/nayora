-- Achats de modèles. Additif : ne touche ni `modeles`, ni `prestations`, ni `commandes`, ni les comptes.
CREATE TABLE "achats_modeles" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "modeleId" TEXT NOT NULL,
  "titre" TEXT NOT NULL,
  "nomSalon" TEXT NOT NULL,
  "prixFcfa" INTEGER NOT NULL,
  "statut" TEXT NOT NULL DEFAULT 'a_payer',
  "transactionIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "payeAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "achats_modeles_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "achats_modeles_userId_createdAt_idx" ON "achats_modeles"("userId", "createdAt");
CREATE INDEX "achats_modeles_modeleId_idx" ON "achats_modeles"("modeleId");

-- Chaque client ne voit que ses achats ; le propriétaire (contexte posé par le serveur) voit tout.
ALTER TABLE "achats_modeles" ENABLE ROW LEVEL SECURITY;
-- FORCE : le rôle applicatif est propriétaire de la table ; sans cela il contournerait la politique.
ALTER TABLE "achats_modeles" FORCE ROW LEVEL SECURITY;
CREATE POLICY achats_modeles_acces ON "achats_modeles"
  USING ("userId" = nullif(current_setting('app.current_user_id', true), '') OR current_setting('app.current_admin', true) = 'on')
  WITH CHECK ("userId" = nullif(current_setting('app.current_user_id', true), '') OR current_setting('app.current_admin', true) = 'on');

-- Un client qui a PAYÉ un modèle peut lire les fichiers livrables de ce modèle (démo, vierge, guide). Politique ajoutée :
-- les politiques existantes de `modele_fichiers` ne changent pas.
CREATE POLICY modele_fichiers_achat ON "modele_fichiers" FOR SELECT
  USING (
    "role" IN ('demo', 'vierge', 'guide')
    AND EXISTS (
      SELECT 1 FROM "achats_modeles" a
      WHERE a."modeleId" = "modele_fichiers"."modeleId"
        AND a."statut" = 'paye'
        AND a."userId" = nullif(current_setting('app.current_user_id', true), '')
    )
  );

-- Le client doit pouvoir lire la fiche du modèle qu'il achète même si le propriétaire l'a retiré du catalogue depuis.
CREATE POLICY modeles_achat ON "modeles" FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM "achats_modeles" a
      WHERE a."modeleId" = "modeles"."id"
        AND a."userId" = nullif(current_setting('app.current_user_id', true), '')
    )
  );

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nayora_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "achats_modeles" TO nayora_app;
  END IF;
END $$;
