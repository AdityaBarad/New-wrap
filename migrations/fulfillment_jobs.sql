CREATE TABLE IF NOT EXISTS public.wrap_fulfillment_jobs (
  slug text PRIMARY KEY REFERENCES public.wraps(slug) ON DELETE CASCADE,
  state text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  next_attempt timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.wrap_fulfillment_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.wrap_fulfillment_jobs FROM anon, authenticated;
GRANT ALL ON public.wrap_fulfillment_jobs TO service_role;
CREATE OR REPLACE FUNCTION public.claim_wrap_job(p_slug text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE claimed text;
BEGIN
  SELECT slug INTO claimed FROM wrap_fulfillment_jobs
    WHERE (p_slug IS NULL OR slug = p_slug) AND attempts < 8
      AND ((state = 'pending' AND next_attempt <= now()) OR (state = 'working' AND lease_until < now()))
    ORDER BY next_attempt FOR UPDATE SKIP LOCKED LIMIT 1;
  IF claimed IS NULL THEN RETURN NULL; END IF;
  UPDATE wrap_fulfillment_jobs SET state='working', attempts=attempts+1,
    lease_until=now()+interval '10 minutes', updated_at=now() WHERE slug=claimed;
  RETURN claimed;
END $$;
REVOKE ALL ON FUNCTION public.claim_wrap_job(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_wrap_job(text) TO service_role;
