CREATE TABLE IF NOT EXISTS public.unverified_contact_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  phone text NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz
);
CREATE INDEX IF NOT EXISTS unverified_contact_leads_created_idx
  ON public.unverified_contact_leads(created_at);
ALTER TABLE public.unverified_contact_leads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unverified_contact_leads FROM anon, authenticated;
GRANT ALL ON public.unverified_contact_leads TO service_role;
