CREATE TABLE public.seating_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Default Layout',
  cols integer NOT NULL DEFAULT 10,
  rows integer NOT NULL DEFAULT 8,
  cells jsonb NOT NULL DEFAULT '[]'::jsonb,
  seats jsonb NOT NULL DEFAULT '{}'::jsonb,
  rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  front_at_top boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX seating_plans_class_idx ON public.seating_plans(class_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seating_plans TO authenticated;
GRANT ALL ON public.seating_plans TO service_role;
ALTER TABLE public.seating_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage seating plans" ON public.seating_plans FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));