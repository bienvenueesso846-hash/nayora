-- Retour arrière : désactive la RLS. À n'utiliser qu'en cas d'incident.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'projects','assets','brand_kits','invitations','api_keys','document_analyses',
    'ai_jobs','qr_codes','comments','export_jobs','audit_logs','subscriptions',
    'usage_records','pages','page_elements','asset_renditions','publications',
    'project_versions','analytics_sessions','analytics_events'
  ] LOOP
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
