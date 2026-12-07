-- Run this NOW in Supabase SQL Editor if pwa_installs exists but has no Data API / globe icon.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.pwa_installs TO anon, authenticated;
GRANT ALL ON TABLE public.pwa_installs TO service_role;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.pwa_installs;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

NOTIFY pgrst, 'reload schema';
