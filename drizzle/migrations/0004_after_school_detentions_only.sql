ALTER TABLE public.detentions ALTER COLUMN detention_type SET DEFAULT 'After School';
CREATE OR REPLACE FUNCTION public.enforce_after_school_detention() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.detention_type := 'After School';
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_after_school_detention() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_after_school_detention BEFORE INSERT OR UPDATE ON public.detentions FOR EACH ROW EXECUTE FUNCTION public.enforce_after_school_detention();
COMMENT ON FUNCTION public.enforce_after_school_detention() IS 'All new and edited detentions take place after school; historical records are retained.';