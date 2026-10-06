import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/lib/useAuth";
import { MARK_CODES, PERIODS, type SchoolClass, type Student } from "@/lib/mis";
import { DAYS, type TimetableSlot } from "@/lib/timetableBuild";
import { ParentLoginButton, PupilLoginButton } from "@/components/AccountLinkButtons";
import { StudentPortalSections } from "@/components/StudentPortalSections";

export const Route = createFileRoute("/_authenticated/students_/$studentId")({
  head: () => ({
    meta: [
      { title: "Student profile — BlakeMIS" },
      { name: "description", content: "Positive points, attendance and timetable for a pupil." },
      { property: "og:title", content: "Student profile — BlakeMIS" },
      { property: "og:description", content: "Positive points, attendance and timetable for a pupil." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StudentPage,
});

const PRESENT = new Set(["/", "\\", "L"]);
const POSITIVE_CATEGORIES = ["Effort", "Kindness", "Excellent work", "Leadership", "Homework", "Other"];

function StudentPage() {
  const { studentId } = Route.useParams();
  const { isStaff, session } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ points: "1", category: "Effort", notes: "" });

  const data = useQuery({
    queryKey: ["student-page", studentId],
    queryFn: async () => {
      const [st, beh, att, enr] = await Promise.all([
        supabase.from("students").select("*").eq("id", studentId).maybeSingle(),
        supabase
          .from("behaviour_events")
          .select("*")
          .eq("student_id", studentId)
          .order("created_at", { ascending: false }),
        supabase.from("attendance_records").select("date, period, mark_code").eq("student_id", studentId),
        supabase.from("class_enrolments").select("classes(*)").eq("student_id", studentId),
      ]);
      if (st.error) throw st.error;
      const classes = ((enr.data ?? []).map((e) => e.classes).filter(Boolean) as unknown as SchoolClass[]);
      let slots: TimetableSlot[] = [];
      if (classes.length) {
        const { data: ts } = await supabase
          .from("timetable_slots")
          .select("*")
          .in("class_id", classes.map((c) => c.id));
        slots = (ts ?? []) as TimetableSlot[];
      }
      return {
        student: st.data as Student | null,
        events: beh.data ?? [],
        marks: att.data ?? [],
        classes,
        slots,
      };
    },
  });

  const addPositive = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("behaviour_events").insert({
        student_id: studentId,
        type: "Positive",
        points: Math.max(1, Number(draft.points) || 1),
        category: draft.category,
        notes: draft.notes || null,
        logged_by: session?.user.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Positive point added");
      setOpen(false);
      setDraft({ points: "1", category: "Effort", notes: "" });
      qc.invalidateQueries({ queryKey: ["student-page", studentId] });
      qc.invalidateQueries({ queryKey: ["behaviour"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (data.isLoading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  const d = data.data;
  if (!d?.student)
    return (
      <div className="p-6 text-sm">
        Student not found. <Link to="/students" className="text-primary underline">Back to students</Link>
      </div>
    );

  const s = d.student;
  const positives = d.events.filter((e) => e.type === "Positive");
  const positivePoints = positives.reduce((a, e) => a + (e.points ?? 0), 0);
  const negativePoints = d.events.filter((e) => e.type === "Negative").reduce((a, e) => a + (e.points ?? 0), 0);
  const attendancePct = d.marks.length
    ? Math.round((d.marks.filter((m) => PRESENT.has(m.mark_code)).length / d.marks.length) * 1000) / 10
    : null;
  const markCounts = MARK_CODES.map((m) => ({
    ...m,
    count: d.marks.filter((x) => x.mark_code === m.code).length,
  })).filter((m) => m.count > 0);
  const classOf = (id: string) => d.classes.find((c) => c.id === id);

  return (
    <>
      <PageHeader
        title={`${s.first_name} ${s.last_name}`}
        subtitle={[s.year_group && `Year ${s.year_group}`, s.roll_group, s.house].filter(Boolean).join(" · ")}
        actions={
          <>
            {isStaff && (
              <Button variant="outline" asChild>
                <Link to="/students">
                  <ArrowLeft className="size-4" /> Students
                </Link>
              </Button>
            )}
            {isStaff && (
              <PupilLoginButton studentId={s.id} linked={!!s.user_id} onDone={() => data.refetch()} />
            )}
            {isStaff && (
              <ParentLoginButton
                studentId={s.id}
                linked={!!(s as Student & { parent_user_id?: string | null }).parent_user_id}
                onDone={() => data.refetch()}
              />
            )}
            {isStaff && (
              <Button onClick={() => setOpen(true)}>
                <Star className="size-4" /> Add positive
              </Button>
            )}
          </>
        }
      />

      <div className="space-y-4 p-4 lg:p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-card p-4 shadow-card">
            <p className="text-xs text-muted-foreground">Positive points</p>
            <p className="text-3xl font-semibold text-success">{positivePoints}</p>
            <p className="text-xs text-muted-foreground">{negativePoints} negative</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4 shadow-card">
            <p className="text-xs text-muted-foreground">Attendance</p>
            <p className={`text-3xl font-semibold ${attendancePct !== null && attendancePct < 90 ? "text-destructive" : ""}`}>
              {attendancePct === null ? "—" : `${attendancePct}%`}
            </p>
            <p className="text-xs text-muted-foreground">{d.marks.length} marks recorded</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4 shadow-card">
            <p className="text-xs text-muted-foreground">Details</p>
            <p className="text-sm">Admission no. {s.admission_num ?? "—"}</p>
            <p className="text-sm">DOB {s.dob ?? "—"}</p>
            {s.medical_notes && <Badge variant="destructive" className="mt-1">Medical</Badge>}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-border bg-card p-4 shadow-card">
            <h2 className="mb-2 font-semibold">Recent positives</h2>
            {positives.length === 0 ? (
              <p className="text-sm text-muted-foreground">No positive points yet.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {positives.slice(0, 15).map((e) => (
                  <li key={e.id} className="flex justify-between gap-2 py-1.5">
                    <span>
                      <span className="font-medium">{e.category ?? "Positive"}</span>
                      {e.notes && <span className="text-muted-foreground"> — {e.notes}</span>}
                    </span>
                    <span className="whitespace-nowrap font-medium text-success">
                      +{e.points} · {new Date(e.created_at).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-border bg-card p-4 shadow-card">
            <h2 className="mb-2 font-semibold">Attendance breakdown</h2>
            {markCounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No attendance marks yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {markCounts.map((m) => (
                  <li key={m.code} className="flex justify-between">
                    <span>
                      <span className="font-mono font-semibold">{m.code}</span> {m.label}
                    </span>
                    <span>{m.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <StudentPortalSections studentId={s.id} classIds={d.classes.map((c) => c.id)} />

        <section className="rounded-lg border border-border bg-card p-4 shadow-card">
          <h2 className="mb-2 font-semibold">Timetable</h2>
          {d.slots.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No lessons yet — enrol this pupil in classes and timetable those classes.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="mis-grid">
                <thead>
                  <tr>
                    <th>Period</th>
                    {DAYS.map((day) => (
                      <th key={day}>{day}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERIODS.map((p) => (
                    <tr key={p.num}>
                      <td className="font-medium">{p.label}</td>
                      {DAYS.map((_, i) => (
                        <td key={i} className="align-top text-xs">
                          {d.slots
                            .filter((x) => x.day_of_week === i + 1 && x.period_num === p.num)
                            .map((x) => (
                              <div key={x.id} className="mb-1 rounded bg-accent px-1.5 py-0.5 text-accent-foreground">
                                <span className="font-medium">{classOf(x.class_id)?.subject}</span>
                                <span className="text-muted-foreground">
                                  {" "}
                                  {classOf(x.class_id)?.class_code}
                                  {x.room ? ` · ${x.room}` : ""}
                                </span>
                              </div>
                            ))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add positive for {s.first_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {POSITIVE_CATEGORIES.map((c) => (
                <Button
                  key={c}
                  type="button"
                  size="sm"
                  variant={draft.category === c ? "default" : "outline"}
                  onClick={() => setDraft((x) => ({ ...x, category: c }))}
                >
                  {c}
                </Button>
              ))}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Points</Label>
              <Input
                type="number"
                min={1}
                className="w-24"
                value={draft.points}
                onChange={(e) => setDraft((x) => ({ ...x, points: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Note (optional)</Label>
              <Input value={draft.notes} onChange={(e) => setDraft((x) => ({ ...x, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => addPositive.mutate()} disabled={addPositive.isPending}>
              Add positive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
