import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Timer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DETENTION_STATUSES,
  DETENTION_TYPES,
  escalate,
  fullName,
  nextSchoolDay,
  studentsQuery,
  today,
} from "@/lib/mis";
import { useAuth } from "@/lib/useAuth";

export const Route = createFileRoute("/_authenticated/detentions")({
  head: () => ({
    meta: [
      { title: "Detention register — BlakeMIS" },
      { name: "description", content: "Daily centralised detention register with automatic escalation." },
      { property: "og:title", content: "Detention register — BlakeMIS" },
      {
        property: "og:description",
        content: "Daily centralised detention register with automatic escalation.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DetentionsPage,
});

type Row = {
  id: string;
  student_id: string;
  scheduled_date: string;
  detention_type: string;
  status: string;
  reason: string | null;
  escalated_from_id: string | null;
  students: { first_name: string; last_name: string; year_group: string | null } | null;
};

function DetentionsPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const students = useQuery(studentsQuery);
  const [date, setDate] = useState(today());
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({
    student_id: "",
    detention_type: "Break",
    scheduled_date: today(),
    reason: "",
  });

  const detentions = useQuery({
    queryKey: ["detention-register", date],
    queryFn: async (): Promise<Row[]> => {
      const { data, error } = await supabase
        .from("detentions")
        .select(
          "id,student_id,scheduled_date,detention_type,status,reason,escalated_from_id,students(first_name,last_name,year_group)",
        )
        .eq("scheduled_date", date)
        .order("detention_type");
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
    },
  });

  const addDetention = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("detentions").insert({
        student_id: draft.student_id,
        detention_type: draft.detention_type,
        scheduled_date: draft.scheduled_date,
        reason: draft.reason || null,
        created_by: user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Detention issued");
      setOpen(false);
      setDraft({ student_id: "", detention_type: "Break", scheduled_date: date, reason: "" });
      qc.invalidateQueries({ queryKey: ["detention-register"] });
      qc.invalidateQueries({ queryKey: ["detentions", today()] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async ({ row, status }: { row: Row; status: string }) => {
      const { error } = await supabase.from("detentions").update({ status }).eq("id", row.id);
      if (error) throw error;

      if (status === "Failed to Attend") {
        const { error: escErr } = await supabase.from("detentions").insert({
          student_id: row.student_id,
          detention_type: escalate(row.detention_type),
          scheduled_date: nextSchoolDay(row.scheduled_date),
          reason: `Escalated: failed to attend ${row.detention_type} detention`,
          escalated_from_id: row.id,
          created_by: user?.id ?? null,
        });
        if (escErr) throw escErr;
        return escalate(row.detention_type);
      }
      return null;
    },
    onSuccess: (escalatedTo) => {
      if (escalatedTo) toast.warning(`Escalated to a ${escalatedTo} detention on the next school day`);
      else toast.success("Status updated");
      qc.invalidateQueries({ queryKey: ["detention-register"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const issueDialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={!students.data?.length}>
          <Plus className="size-4" /> Issue detention
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Issue a detention</DialogTitle>
          <DialogDescription>
            Failing to attend automatically escalates to the next tier on the following school day.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Student</Label>
            <Select
              value={draft.student_id}
              onValueChange={(v) => setDraft((d) => ({ ...d, student_id: v }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {(students.data ?? []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {fullName(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Type</Label>
            <Select
              value={draft.detention_type}
              onValueChange={(v) => setDraft((d) => ({ ...d, detention_type: v }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DETENTION_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Date</Label>
            <Input
              type="date"
              value={draft.scheduled_date}
              onChange={(e) => setDraft((d) => ({ ...d, scheduled_date: e.target.value }))}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Reason</Label>
            <Input
              maxLength={200}
              value={draft.reason}
              onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => addDetention.mutate()} disabled={!draft.student_id || addDetention.isPending}>
            Issue detention
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <PageHeader
        title="Daily detention register"
        subtitle="Break, after school and headteacher detentions"
        actions={
          <>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-40" />
            {issueDialog}
          </>
        }
      />

      <div className="space-y-4 p-4 lg:p-6">
        {DETENTION_TYPES.map((type) => {
          const rows = (detentions.data ?? []).filter((r) => r.detention_type === type);
          return (
            <div key={type} className="rounded-lg border border-border bg-card shadow-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-sm font-semibold">{type} detention</h2>
                <Badge variant="secondary">{rows.length} student(s)</Badge>
              </div>
              {rows.length ? (
                <div className="overflow-x-auto">
                  <table className="mis-grid">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Year</th>
                        <th>Reason</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id}>
                          <td className="font-medium">
                            {r.students ? `${r.students.last_name}, ${r.students.first_name}` : "—"}
                          </td>
                          <td>{r.students?.year_group ?? "—"}</td>
                          <td>
                            {r.reason ?? "—"}
                            {r.escalated_from_id && (
                              <Badge variant="destructive" className="ml-2">
                                Escalated
                              </Badge>
                            )}
                          </td>
                          <td>
                            <Badge
                              variant={
                                r.status === "Attended"
                                  ? "default"
                                  : r.status === "Failed to Attend"
                                    ? "destructive"
                                    : "secondary"
                              }
                            >
                              {r.status}
                            </Badge>
                          </td>
                          <td>
                            <Select value={r.status} onValueChange={(v) => setStatus.mutate({ row: r, status: v })}>
                              <SelectTrigger className="h-8 w-44">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {DETENTION_STATUSES.map((s) => (
                                  <SelectItem key={s} value={s}>
                                    {s}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="px-4 py-6 text-sm text-muted-foreground">
                  No students assigned to {type.toLowerCase()} detention on this date.
                </p>
              )}
            </div>
          );
        })}

        {!students.data?.length && (
          <EmptyState
            icon={Timer}
            title="No students to place in detention"
            description="Add your student roll before issuing detentions."
            actions={
              <Button asChild>
                <Link to="/students">Add students</Link>
              </Button>
            }
          />
        )}
      </div>
    </>
  );
}
