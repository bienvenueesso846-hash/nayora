-- `projects` n'est plus lisible que par son organisation : la marque et le
-- titre dont le lecteur public a besoin sont désormais figés dans la
-- publication. Ferme le dernier chemin de lecture inter-organisations.
DROP POLICY IF EXISTS tenant_isolation ON projects;
CREATE POLICY tenant_isolation ON projects
  USING ("organizationId" = app_current_org())
  WITH CHECK ("organizationId" = app_current_org());
