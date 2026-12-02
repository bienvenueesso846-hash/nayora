-- Rétablissement temporaire de l'accès public à `projects` : le lecteur en
-- production sélectionne encore la relation et plante sans elle. Retiré dès
-- que le build corrigé est en ligne.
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
