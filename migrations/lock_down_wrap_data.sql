-- Run in a staging project first. Back up the database and storage.
-- Deploy the matching server routes and set server secrets in the same rollout.
-- This removes legacy anonymous access to customer data.
DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT schemaname, tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('wraps','users','leads','payments')
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
  END LOOP;
END $$;
ALTER TABLE public.wraps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.wraps, public.users, public.leads, public.payments FROM anon, authenticated;
GRANT ALL ON public.wraps, public.users, public.leads, public.payments TO service_role;
-- Plans remain readable by the checkout.
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.plans TO anon, authenticated;
DROP POLICY IF EXISTS "Anyone can view plans" ON public.plans;
CREATE POLICY "Anyone can view plans" ON public.plans FOR SELECT USING (true);
-- Private bucket. Existing public URLs must be served through signed URLs.
UPDATE storage.buckets SET public = false WHERE id = 'wrap-assets';
DROP POLICY IF EXISTS "Public Read Access" ON storage.objects;
DROP POLICY IF EXISTS "Public Insert Access" ON storage.objects;
DROP POLICY IF EXISTS "Public Update Access" ON storage.objects;
-- Inspect any additional storage policies that grant access to wrap-assets.
CREATE TABLE IF NOT EXISTS public.wrapsy_rate_limits (
  key text PRIMARY KEY, window_start timestamptz NOT NULL, hits integer NOT NULL
);
ALTER TABLE public.wrapsy_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.wrapsy_rate_limits FROM anon, authenticated;
GRANT ALL ON public.wrapsy_rate_limits TO service_role;
CREATE OR REPLACE FUNCTION public.consume_wrapsy_limit(p_key text, p_seconds integer, p_limit integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  INSERT INTO wrapsy_rate_limits(key,window_start,hits) VALUES(p_key,now(),1)
  ON CONFLICT (key) DO UPDATE SET
    hits = CASE WHEN wrapsy_rate_limits.window_start < now() - make_interval(secs => p_seconds)
      THEN 1 ELSE wrapsy_rate_limits.hits + 1 END,
    window_start = CASE WHEN wrapsy_rate_limits.window_start < now() - make_interval(secs => p_seconds)
      THEN now() ELSE wrapsy_rate_limits.window_start END
  RETURNING hits INTO n;
  RETURN n <= p_limit;
END $$;
REVOKE ALL ON FUNCTION public.consume_wrapsy_limit(text,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_wrapsy_limit(text,integer,integer) TO service_role;

-- Explicit permission is required before a customer wrap appears in the homepage showcase.
ALTER TABLE public.wraps ADD COLUMN IF NOT EXISTS showcase_consent boolean NOT NULL DEFAULT false;

ALTER TABLE public.wraps ADD COLUMN IF NOT EXISTS dedication text;
ALTER TABLE public.wraps ADD COLUMN IF NOT EXISTS story_theme text DEFAULT 'romance';
