CREATE TABLE public.pupil_logins (
  student_id uuid PRIMARY KEY REFERENCES public.students(id) ON DELETE CASCADE,
  username text NOT NULL,
  password text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pupil_logins TO authenticated;
GRANT ALL ON public.pupil_logins TO service_role;
ALTER TABLE public.pupil_logins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff view pupil logins" ON public.pupil_logins FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));