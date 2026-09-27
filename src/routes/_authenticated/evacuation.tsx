import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Flame } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fullName, studentsQuery, today } from "@/lib/mis";

export const Route = createFileRoute("/_authenticated/evacuation")({
  head: () => ({
    meta: [
      { title: "Fire drill mode — VerdantMIS" },
      { name: "description", content: "Live emergency evacuation register built from today's marks." },
      { property: "og:title", content: "Fire drill mode — VerdantMIS" },
      { property: "og:description", content: "Live emergency evacuation register built from today's marks." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EvacuationPage,
});

function EvacuationPage() {
  const students = useQuery(studentsQuery);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [started, setStarted] = useState(false);

  const marks = useQuery({
    queryKey: ["evac-marks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_records")
        .select("student_id,mark_code")
        .eq("date", today());
      if (error) throw error;
      return data ?? [];
    },
  });

  const expected = (students.data ?? []).filter((s) => {
    const m = (marks.data ?? []).filter((x) => x.student_id === s.id);
    if (!m.length) return true;
    return m.some((x) => ["/", "\\", "L"].includes(x.mark_code));
  });

  const accounted = expected.filter((s) => checked[s.id]).length;

  return (
    <>
      <PageHeader
        title="Emergency evacuation register"
        subtitle="Fire drill mode — everyone marked in today"
        actions={
          <>
            <Badge variant={accounted === expected.length && expected.length > 0 ? "default" : "destructive"}>
              {accounted} of {expected.length} accounted for
            </Badge>
            <Button
              variant={started ? "outline" : "destructive"}
              onClick={() => {
                setStarted(true);
                setChecked({});
              }}
            >
              <Flame className="size-4" /> {started ? "Restart drill" : "Start drill"}
            </Button>
          </>
        }
      />

      <div className="p-4 lg:p-6">
        {!expected.length ? (
          <EmptyState
            icon={Flame}
            title="Nobody on roll to evacuate"
            description="Add students and take registers — the evacuation list is built from today's live marks."
          />
        ) : (
          <div className="rounded-lg border border-border bg-card shadow-card">
            <ul className="divide-y divide-border">
              {expected.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setChecked((c) => ({ ...c, [s.id]: !c[s.id] }))}
                    className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm ${
                      checked[s.id] ? "bg-accent" : ""
                    }`}
                  >
                    <span className="font-medium">{fullName(s)}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{s.roll_group ?? ""}</span>
                      <Badge variant={checked[s.id] ? "default" : "secondary"}>
                        {checked[s.id] ? "Safe" : "Tap when seen"}
                      </Badge>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
