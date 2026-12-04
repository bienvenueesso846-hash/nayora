CREATE TABLE "commandes" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "plan" TEXT NOT NULL,
  "payee" BOOLEAN NOT NULL DEFAULT false,
  "utilisees" INTEGER NOT NULL DEFAULT 0,
  "brouillon" BOOLEAN NOT NULL DEFAULT false,
  "transactionIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "payeeAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "commandes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "commandes_userId_createdAt_idx" ON "commandes"("userId", "createdAt");

-- Chaque utilisateur ne voit que ses commandes (contexte posé par withUser()).
-- Sans politique, l'API publique de Supabase exposerait la table.
ALTER TABLE "commandes" ENABLE ROW LEVEL SECURITY;
CREATE POLICY commandes_proprietaire ON "commandes"
  USING ("userId" = nullif(current_setting('app.current_user_id', true), ''))
  WITH CHECK ("userId" = nullif(current_setting('app.current_user_id', true), ''));

-- Droits du rôle applicatif, s'il existe sur cette base.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nayora_app') THEN
    GRANT SELECT, INSERT, UPDATE ON "commandes" TO nayora_app;
  END IF;
END $$;
