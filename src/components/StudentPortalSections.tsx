import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/mis";

/** Alerts, detentions and homework for one pupil — shown to staff, the pupil and their parent. */
export function StudentPortalSections({ studentId, classIds }: { studentId: string; classIds: string[] }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["student-portal", studentId, classIds.join(",")],
    queryFn: async () => {
      const [al, det, hw, sub] = await Promise.all([
        supabase.from("alerts").select("*").eq("student_id", studentId).order("created_at", { ascending: false }).limit(30),
        supabase.from("detentions").select("*").eq("student_id", studentId).order("scheduled_date", { ascending: false }).limit(20),
        classIds.length
          ? supabase.from("homework_assignments").select("id,title,due_date,class_id").in("class_id", classIds).order("due_date", { ascending: false }).limit(30)
          : Promise.resolve({ data: [] as { id: string; title: string; due_date: string; class_id: string }[] }),
        supabase.from("homework_submissions").select("assignment_id,status,grade,feedback_notes").eq("student_id", studentId),
      ]);
      return { alerts: al.data ?? [], detentions: det.data ?? [], homework: hw.data ?? [], subs: sub.data ?? [] };
    },
  });
  const d = q.data;
  if (!d) return null;
  const t = today();

  const markRead = async (id: string) => {
    await supabase.from("alerts").update({ is_read: true }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["student-portal", studentId] });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="rounded-lg border border-border bg-card p-4 shadow-card">
        <h2 className="mb-2 flex items-center gap-2 font-semibold">
          <Bell className="size-4" /> Alerts
        </h2>
        {d.alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No alerts.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {d.alerts.map((a) => (
              <li key={a.id} className="py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{a.title}</span>
                  <Badge variant={a.kind === "absence" ? "destructive" : "secondary"}>{a.kind}</Badge>
                </div>
                {a.message && <p className="text-muted-foreground">{a.message}</p>}
                <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-border bg-card p-4 shadow-card">
        <h2 className="mb-2 font-semibold">Detentions</h2>
        {d.detentions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No detentions.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {d.detentions.map((x) => (
              <li key={x.id} className="py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{x.detention_type}</span>
                  <Badge variant={x.status === "Failed to Attend" ? "destructive" : "secondary"}>{x.status}</Badge>
                </div>
                <p className="text-muted-foreground">
                  {x.scheduled_date}
                  {x.reason ? ` — ${x.reason}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-border bg-card p-4 shadow-card">
        <h2 className="mb-2 font-semibold">Homework</h2>
        {d.homework.length === 0 ? (
          <p className="text-sm text-muted-foreground">No homework set.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {d.homework.map((h) => {
              const s = d.subs.find((x) => x.assignment_id === h.id);
              const done = s && s.status !== "Pending";
              const label = done ? s.status : h.due_date < t ? "Overdue" : h.due_date === t ? "Due today" : "To do";
              return (
                <li key={h.id} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{h.title}</span>
                    <Badge variant={label === "Overdue" ? "destructive" : done ? "default" : "secondary"}>{label}</Badge>
                  </div>
                  <p className="text-muted-foreground">
                    Due {h.due_date}
                    {s?.grade != null ? ` · Grade ${s.grade}` : ""}
                    {s?.feedback_notes ? ` · ${s.feedback_notes}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {d.alerts.some((a) => !a.is_read) && (
        <div className="lg:col-span-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => Promise.all(d.alerts.filter((a) => !a.is_read).map((a) => markRead(a.id)))}
          >
            Mark alerts as read
          </Button>
        </div>
      )}
    </div>
  );
}
