import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { classesQuery, studentsQuery, today, HOUSES } from "@/lib/mis";
import { useAuth } from "@/lib/useAuth";
import { Flame, Timer, Users, GraduationCap, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — VerdantMIS" },
      { name: "description", content: "Today's registers, detentions and house points at a glance." },
      { property: "og:title", content: "Dashboard — VerdantMIS" },
      { property: "og:description", content: "Today's registers, detentions and house points at a glance." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { fullName } = useAuth();
  const students = useQuery(studentsQuery);
  const classes = useQuery(classesQuery);

  const detentions = useQuery({
    queryKey: ["detentions", today()],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("detentions")
        .select("id,status")
        .eq("scheduled_date", today());
      if (error) throw error;
      return data ?? [];
    },
  });

  const housePoints = useQuery({
    queryKey: ["house-points"],
    queryFn: async () => {
      const [{ data: events, error: eventsError }, { data: pupils, error: pupilsError }] =
        await Promise.all([
          supabase.from("behaviour_events").select("points,type,students(house)"),
          supabase.from("students").select("house"),
        ]);
      if (eventsError) throw eventsError;
      if (pupilsError) throw pupilsError;

      const totals: Record<string, number> = {};
      // Seed with the houses actually used by pupils on roll.
      for (const p of pupils ?? []) {
        const h = p.house?.trim();
        if (h) totals[h] = 0;
      }
      for (const row of events ?? []) {
        const house = (row.students as { house: string | null } | null)?.house?.trim();
        if (!house) continue;
        totals[house] = (totals[house] ?? 0) + (row.type === "Positive" ? row.points : -row.points);
      }
      return Object.entries(totals).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    },
  });

  const attendanceToday = useQuery({
    queryKey: ["attendance-today"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_records")
        .select("mark_code")
        .eq("date", today());
      if (error) throw error;
      const marks = data ?? [];
      const present = marks.filter((m) => ["/", "\\", "L"].includes(m.mark_code)).length;
      return { total: marks.length, present };
    },
  });

  const stats = [
    { label: "Students on roll", value: students.data?.length ?? 0, icon: Users, to: "/students" },
    { label: "Teaching classes", value: classes.data?.length ?? 0, icon: GraduationCap, to: "/classes" },
    { label: "Detentions today", value: detentions.data?.length ?? 0, icon: Timer, to: "/detentions" },
    {
      label: "Marks recorded today",
      value: attendanceToday.data?.total ?? 0,
      icon: Flame,
      to: "/register",
    },
  ] as const;

  return (
    <>
      <PageHeader
        title={`Good day${fullName ? `, ${fullName.split(" ")[0]}` : ""}`}
        subtitle={new Date().toLocaleDateString(undefined, {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/students">Import students</Link>
            </Button>
            <Button asChild>
              <Link to="/register">Take register</Link>
            </Button>
          </>
        }
      />

      <div className="space-y-6 p-4 lg:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <Link
              key={s.label}
              to={s.to}
              className="rounded-lg border border-border bg-card p-4 shadow-card transition-colors hover:border-primary"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {s.label}
                </p>
                <s.icon className="size-4 text-primary" />
              </div>
              <p className="mt-2 text-2xl font-semibold">{s.value}</p>
            </Link>
          ))}
        </div>

        {(students.data?.length ?? 0) === 0 && (
          <div className="rounded-lg border border-border bg-card p-5 shadow-card">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 size-5 text-warning" />
              <div>
                <h2 className="text-sm font-semibold">Set up your school</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  VerdantMIS is empty. Work through these steps to get registers running.
                </p>
                <ol className="mt-3 space-y-2 text-sm">
                  <li>
                    1. <Link to="/students" className="font-medium text-primary underline">Add or import students</Link>
                  </li>
                  <li>
                    2. <Link to="/classes" className="font-medium text-primary underline">Create classes and enrol students</Link>
                  </li>
                  <li>
                    3. <Link to="/timetable" className="font-medium text-primary underline">Add timetable slots</Link>
                  </li>
                  <li>
                    4. <Link to="/register" className="font-medium text-primary underline">Take your first register</Link>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-border bg-card p-5 shadow-card">
            <h2 className="text-sm font-semibold">Inter-house leaderboard</h2>
            <div className="mt-4 space-y-2">
              {(housePoints.data ?? []).map(([house, points], i) => (
                <div key={house} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <Badge variant={i === 0 ? "default" : "secondary"}>{i + 1}</Badge>
                    {house}
                  </span>
                  <span className="font-semibold">{points} pts</span>
                </div>
              ))}
              {!housePoints.data?.some(([, p]) => p !== 0) && (
                <p className="text-sm text-muted-foreground">
                  No conduct points logged yet — house totals update as staff log behaviour.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-5 shadow-card">
            <h2 className="text-sm font-semibold">Attendance today</h2>
            <p className="mt-4 text-3xl font-semibold">
              {attendanceToday.data?.present ?? 0}
              <span className="text-base font-normal text-muted-foreground">
                {" "}
                of {attendanceToday.data?.total ?? 0} marks present
              </span>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Marks are counted as they are saved from class registers.
            </p>
            <div className="mt-4 flex gap-2">
              <Button asChild size="sm" variant="outline">
                <Link to="/pastoral">First-day absence hub</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/evacuation">Fire drill mode</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
