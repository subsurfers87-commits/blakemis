CREATE OR REPLACE FUNCTION public.guard_submitted_register() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  r := COALESCE(NEW, OLD);
  IF r.class_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.register_submissions s WHERE s.class_id = r.class_id AND s.date = r.date AND s.period = r.period) THEN
    RAISE EXCEPTION 'This register column has been submitted. An admin must unsubmit it first.';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;