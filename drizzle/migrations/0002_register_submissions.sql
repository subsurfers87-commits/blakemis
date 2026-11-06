CREATE TABLE public.register_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  date date NOT NULL,
  period int NOT NULL,
  submitted_by uuid,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, date, period)
);
GRANT SELECT, INSERT, DELETE ON public.register_submissions TO authenticated;
GRANT ALL ON public.register_submissions TO service_role;
ALTER TABLE public.register_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff view submissions" ON public.register_submissions FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff submit registers" ON public.register_submissions FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Admins unsubmit registers" ON public.register_submissions FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.guard_submitted_register() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  r := COALESCE(NEW, OLD);
  IF r.class_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.register_submissions s WHERE s.class_id = r.class_id AND s.date = r.date AND s.period = r.period) THEN
    RAISE EXCEPTION 'This register column has been submitted. Ask an admin to unsubmit it.';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER guard_submitted_register BEFORE INSERT OR UPDATE OR DELETE ON public.attendance_records FOR EACH ROW EXECUTE FUNCTION public.guard_submitted_register();