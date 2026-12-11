CREATE TABLE IF NOT EXISTS public.fellowship_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description jsonb,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  location text,
  event_type text NOT NULL DEFAULT 'fellowship',
  status public.content_status NOT NULL DEFAULT 'draft',
  cover_url text,
  cloudinary_public_id text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fellowship_events_time_check CHECK (ends_at IS NULL OR ends_at >= starts_at)
);
CREATE INDEX IF NOT EXISTS fellowship_events_published_start_idx ON public.fellowship_events(starts_at) WHERE status='published';
ALTER TABLE public.fellowship_events ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fellowship_events TO authenticated;
DROP POLICY IF EXISTS fellowship_events_published_read ON public.fellowship_events;
CREATE POLICY fellowship_events_published_read ON public.fellowship_events FOR SELECT TO authenticated USING (status='published' OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role IN ('executive','admin','super_admin')));
DROP POLICY IF EXISTS fellowship_events_admin_insert ON public.fellowship_events;
CREATE POLICY fellowship_events_admin_insert ON public.fellowship_events FOR INSERT TO authenticated WITH CHECK (created_by=auth.uid() AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role IN ('executive','admin','super_admin')));
DROP POLICY IF EXISTS fellowship_events_admin_update ON public.fellowship_events;
CREATE POLICY fellowship_events_admin_update ON public.fellowship_events FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role IN ('executive','admin','super_admin'))) WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role IN ('executive','admin','super_admin')));
DROP POLICY IF EXISTS fellowship_events_admin_delete ON public.fellowship_events;
CREATE POLICY fellowship_events_admin_delete ON public.fellowship_events FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=auth.uid() AND p.role IN ('executive','admin','super_admin')));
