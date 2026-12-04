CREATE TABLE "creations" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "commandeId" TEXT NOT NULL,
  "brief" JSONB NOT NULL,
  "contenu" JSONB NOT NULL,
  "photos" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "publie" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "creations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "creations_userId_createdAt_idx" ON "creations"("userId", "createdAt");

ALTER TABLE "creations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "creations" FORCE ROW LEVEL SECURITY;
CREATE POLICY creations_proprietaire ON "creations"
  USING ("userId" = nullif(current_setting('app.current_user_id', true), ''))
  WITH CHECK ("userId" = nullif(current_setting('app.current_user_id', true), ''));
-- Lecture publique des seules créations mises en ligne par leur auteur.
CREATE POLICY creations_publiees ON "creations" FOR SELECT USING ("publie");

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nayora_app') THEN
    GRANT SELECT, INSERT, UPDATE ON "creations" TO nayora_app;
  END IF;
END $$;
