create or replace function public.my_student_class_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select e.class_id from public.class_enrolments e join public.students s on s.id = e.student_id
  where s.user_id = auth.uid() or s.parent_user_id = auth.uid()
$$;
revoke execute on function public.my_student_class_ids() from public, anon;
grant execute on function public.my_student_class_ids() to authenticated, service_role;

drop policy "signed in read classes" on public.classes;
create policy "signed in read classes" on public.classes for select to authenticated
  using ((select public.is_staff((select auth.uid()))) or id in (select public.my_student_class_ids()));

drop policy "signed in read timetable" on public.timetable_slots;
create policy "signed in read timetable" on public.timetable_slots for select to authenticated
  using ((select public.is_staff((select auth.uid()))) or class_id in (select public.my_student_class_ids()));

drop policy "signed in read homework" on public.homework_assignments;
create policy "signed in read homework" on public.homework_assignments for select to authenticated
  using ((select public.is_staff((select auth.uid()))) or class_id in (select public.my_student_class_ids()));

drop policy "signed in read layouts" on public.classroom_layouts;
create policy "signed in read layouts" on public.classroom_layouts for select to authenticated
  using ((select public.is_staff((select auth.uid()))));

drop policy "roles readable" on public.user_roles;
create policy "roles readable" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));

drop policy "profiles readable by signed in" on public.profiles;
create policy "profiles readable by signed in" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff((select auth.uid())))
    or id in (select c.teacher_id from public.classes c where c.id in (select public.my_student_class_ids())));