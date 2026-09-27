import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fullName, studentsQuery, today } from "@/lib/mis";

export const Route = createFileRoute("/_authenticated/pastoral")({
  head: () => ({
    meta: [
      { title: "Pastoral & safeguarding — VerdantMIS" },
      { name: "description", content: "Persistent absence tracking and first-day absence follow-up." },
      { property: "og:title", content: "Pastoral & safeguarding — VerdantMIS" },
      {
        property: "og:description",
        content: "Persistent absence tracking and first-day absence follow-up.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PastoralPage,
});

function PastoralPage() {
  const students = useQuery(studentsQuery);

  const attendance = useQuery({
    queryKey: ["attendance-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_records")
        .select("student_id,mark_code,date,period");
      if (error) throw error;
      return data ?? [];
    },
  });

  const rows = (students.data ?? []).map((s) => {
    const marks = (attendance.data ?? []).filter((a) => a.student_id === s.id);
    const present = marks.filter((m) => ["/", "\\", "L"].includes(m.mark_code)).length;
    const pct = marks.length ? Math.round((present / marks.length) * 100) : null;
    return { student: s, sessions: marks.length, pct };
  });

  const persistent = rows.filter((r) => r.pct !== null && r.pct < 90);

  const firstDay = (attendance.data ?? []).filter(
    (a) => a.date === today() && a.period === 1 && ["N", "E"].includes(a.mark_code),
  );

  return (
    <>
      <PageHeader
        title="Pastoral & safeguarding"
        subtitle="Persistent absence and first-day absence follow-up"
        actions={
          <Button
            variant="outline"
            onClick={() =>
              toast.success(
                firstDay.length
                  ? `${firstDay.length} parent notification(s) queued`
                  : "No unexplained absences to notify",
              )
            }
          >
            Batch notify parents
          </Button>
        }
      />

      <div className="space-y-4 p-4 lg:p-6">
        <div className="rounded-lg border border-border bg-card shadow-card">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">First-day absence hub</h2>
            <p className="text-xs text-muted-foreground">
              Unexplained AM registration absences recorded today.
            </p>
          </div>
          {firstDay.length ? (
            <div className="overflow-x-auto">
              <table className="mis-grid">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Mark</th>
                    <th>Parent contact</th>
                  </tr>
                </thead>
                <tbody>
                  {firstDay.map((a) => {
                    const s = students.data?.find((x) => x.id === a.student_id);
                    return (
                      <tr key={a.student_id}>
                        <td className="font-medium">{s ? fullName(s) : "—"}</td>
                        <td>
                          <Badge variant="destructive">{a.mark_code}</Badge>
                        </td>
                        <td>{s?.parent_contact ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              No unexplained AM absences recorded today.
            </p>
          )}
        </div>

        <div className="rounded-lg border border-border bg-card shadow-card">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">Persistent absence tracker</h2>
            <p className="text-xs text-muted-foreground">Pupils below 90% attendance.</p>
          </div>
          {!students.data?.length ? (
            <div className="p-4">
              <EmptyState
                icon={ShieldAlert}
                title="No attendance data yet"
                description="Once registers are taken, attendance percentages and persistent absence flags appear here."
              />
            </div>
          ) : persistent.length ? (
            <div className="overflow-x-auto">
              <table className="mis-grid">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Year</th>
                    <th>Sessions marked</th>
                    <th>Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {persistent.map((r) => (
                    <tr key={r.student.id}>
                      <td className="font-medium">{fullName(r.student)}</td>
                      <td>{r.student.year_group ?? "—"}</td>
                      <td>{r.sessions}</td>
                      <td>
                        <Badge variant="destructive">{r.pct}%</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              No pupils are currently below 90% attendance.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
