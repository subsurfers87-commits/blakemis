CREATE TABLE public.student_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_codes TO authenticated;
GRANT ALL ON public.student_codes TO service_role;
ALTER TABLE public.student_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read codes" ON public.student_codes FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "admins manage codes" ON public.student_codes FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.student_code_assignments (
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  code_id uuid NOT NULL REFERENCES public.student_codes(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, code_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_code_assignments TO authenticated;
GRANT ALL ON public.student_code_assignments TO service_role;
ALTER TABLE public.student_code_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read code assignments" ON public.student_code_assignments FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "admins manage code assignments" ON public.student_code_assignments FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

INSERT INTO public.student_codes (code, label) VALUES ('M','Medication'),('FM','Free school meals');