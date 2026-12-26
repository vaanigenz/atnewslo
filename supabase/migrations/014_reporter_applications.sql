-- AT@NewsLo Migration 014: Simple Reporter Verification Applications (idempotent)
-- Paste once into Supabase Dashboard -> SQL Editor -> Run.
-- Security invariant: applicants start strictly as status='pending' and role='reader';
-- only authorized editors/admins can approve or reject via server-side API.

CREATE TABLE IF NOT EXISTS public.reporter_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  reporter_id_code text NOT NULL,
  organization text,
  mandal_id text NOT NULL,
  phone text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reporter_applications_status_created
  ON public.reporter_applications (status, created_at DESC);

ALTER TABLE public.reporter_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reporter_apps_select_own" ON public.reporter_applications;
CREATE POLICY "reporter_apps_select_own"
  ON public.reporter_applications
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "reporter_apps_insert_own_pending" ON public.reporter_applications;
CREATE POLICY "reporter_apps_insert_own_pending"
  ON public.reporter_applications
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

-- Explicitly forbid direct client UPDATE/DELETE; status changes happen ONLY via server service_role API.
REVOKE UPDATE, DELETE ON public.reporter_applications FROM anon, authenticated;
GRANT SELECT, INSERT ON public.reporter_applications TO authenticated;
GRANT ALL ON public.reporter_applications TO service_role;
