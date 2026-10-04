CREATE TABLE public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text NOT NULL,
  message text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.alerts TO authenticated;
GRANT ALL ON public.alerts TO service_role;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage alerts" ON public.alerts FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "view own alerts" ON public.alerts FOR SELECT TO authenticated USING (public.can_view_student(student_id));

CREATE OR REPLACE FUNCTION public.next_school_day(_d date) RETURNS date LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE d date := _d + 1;
BEGIN
  WHILE extract(isodow FROM d) IN (6,7) LOOP d := d + 1; END LOOP;
  RETURN d;
END $$;

CREATE OR REPLACE FUNCTION public.on_attendance_mark() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE dd date;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.mark_code = OLD.mark_code THEN RETURN NEW; END IF;
  IF NEW.mark_code = 'L' THEN
    dd := public.next_school_day(NEW.date);
    IF NOT EXISTS (SELECT 1 FROM public.detentions WHERE student_id = NEW.student_id AND scheduled_date = dd AND reason LIKE 'Late to %') THEN
      INSERT INTO public.detentions (student_id, scheduled_date, detention_type, reason, created_by)
      VALUES (NEW.student_id, dd, 'After School', 'Late to register on ' || to_char(NEW.date,'DD/MM/YYYY'), NEW.recorded_by);
    END IF;
  ELSIF NEW.mark_code = 'N' THEN
    IF NOT EXISTS (SELECT 1 FROM public.alerts WHERE student_id = NEW.student_id AND kind = 'absence' AND created_at::date = NEW.date) THEN
      INSERT INTO public.alerts (student_id, kind, title, message)
      VALUES (NEW.student_id, 'absence', 'Unexplained absence', 'Marked absent with no reason on ' || to_char(NEW.date,'DD/MM/YYYY') || '. Please contact the school.');
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER attendance_mark_auto AFTER INSERT OR UPDATE OF mark_code ON public.attendance_records FOR EACH ROW EXECUTE FUNCTION public.on_attendance_mark();

CREATE OR REPLACE FUNCTION public.on_detention_created() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.alerts (student_id, kind, title, message)
  VALUES (NEW.student_id, 'detention', NEW.detention_type || ' detention issued',
    'Scheduled for ' || to_char(NEW.scheduled_date,'Dy DD/MM/YYYY') || COALESCE('. Reason: ' || NEW.reason, '.'));
  RETURN NEW;
END $$;
CREATE TRIGGER detention_created_alert AFTER INSERT ON public.detentions FOR EACH ROW EXECUTE FUNCTION public.on_detention_created();

REVOKE EXECUTE ON FUNCTION public.on_attendance_mark() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.on_detention_created() FROM PUBLIC, anon, authenticated;