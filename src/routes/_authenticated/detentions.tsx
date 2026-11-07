import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Plus, Search, Timer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { StudentPicker } from "@/components/StudentPicker";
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
  const [type, setType] = useState<string>("Break");
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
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

  const sessionRows = (detentions.data ?? [])
    .filter((row) => row.detention_type === type)
    .sort((a, b) => `${a.students?.last_name ?? ""} ${a.students?.first_name ?? ""}`.localeCompare(`${b.students?.last_name ?? ""} ${b.students?.first_name ?? ""}`));
  const rows = sessionRows.filter((row) =>
    `${row.students?.first_name ?? ""} ${row.students?.last_name ?? ""}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const attended = sessionRows.filter((row) => row.status === "Attended").length;
  const late = sessionRows.filter((row) => row.status === "Late").length;
  const missing = sessionRows.filter((row) => row.status === "Failed to Attend").length;
  const statusTone = (status: string) => status === "Attended"
    ? "bg-success text-success-foreground border-success"
    : status === "Late" ? "bg-warning text-warning-foreground border-warning"
    : status === "Failed to Attend" ? "bg-destructive text-destructive-foreground border-destructive"
    : "bg-card text-muted-foreground";
  const statusMark = (status: string) => status === "Attended" ? "/" : status === "Late" ? "L" : status === "Failed to Attend" ? "N" : status === "Rescheduled" ? "R" : "—";

  const issueDialog = (
    <Dialog open={open} onOpenChange={(value) => {
      setOpen(value);
      if (value) setDraft((current) => ({ ...current, detention_type: type, scheduled_date: date }));
    }}>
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
            <StudentPicker
              students={students.data ?? []}
              value={draft.student_id}
              onChange={(v) => setDraft((d) => ({ ...d, student_id: v }))}
            />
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
              aria-label="Detention date"
              type="date"
              value={draft.scheduled_date}
              onChange={(e) => setDraft((d) => ({ ...d, scheduled_date: e.target.value }))}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Reason</Label>
            <Input
              aria-label="Reason"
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
        title="Detention register"
      />
      <div className="sticky top-0 z-20 border-b border-border bg-card">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 lg:px-6">
          <Button variant="outline" asChild><Link to="/register"><ArrowLeft className="size-4" /> Class registers</Link></Button>
          {issueDialog}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-3 lg:px-6">
          <Input aria-label="Register date" type="date" value={date} onChange={(e) => { setDate(e.target.value); setActiveId(null); }} className="w-40" />
          <div role="group" aria-label="Detention session" className="flex flex-wrap gap-1">
            {DETENTION_TYPES.map((session) => <Button key={session} size="sm" variant={type === session ? "default" : "outline"} aria-pressed={type === session} onClick={() => { setType(session); setActiveId(null); }}>
              {session}<span className="tabular-nums">{(detentions.data ?? []).filter((row) => row.detention_type === session).length}</span>
            </Button>)}
          </div>
          <span className="text-sm font-semibold text-success">{attended + late} of {sessionRows.length} Present</span>
        </div>
      </div>
      <div className="space-y-4 p-4 lg:p-6">
        <div className="grid grid-cols-3 gap-3 border-b border-border pb-4">
          <div><p className="text-xs text-muted-foreground">Present</p><p className="text-xl font-semibold text-success tabular-nums">{attended}</p></div>
          <div><p className="text-xs text-muted-foreground">Late</p><p className="text-xl font-semibold text-warning tabular-nums">{late}</p></div>
          <div><p className="text-xs text-muted-foreground">Not attended</p><p className="text-xl font-semibold text-destructive tabular-nums">{missing}</p></div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">{type} detention · {sessionRows.length} pupils</h2>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input aria-label="Search detention register" placeholder="Search pupil names…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        {detentions.isError ? <p role="alert" className="text-sm text-destructive">Unable to load detentions: {detentions.error.message}</p> : detentions.isPending ? <p className="text-sm text-muted-foreground">Loading detention register…</p> : rows.length ? (
          <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
            <table className="mis-grid">
              <thead><tr><th className="sticky left-0 z-10 bg-muted">Student</th><th className="bg-accent text-accent-foreground">Mark</th><th>Year</th><th>Status</th><th>Reason</th></tr></thead>
              <tbody>{rows.map((row, index) => (
                <tr key={row.id} className={activeId === row.id ? "bg-accent" : ""}>
                  <td className={`sticky left-0 font-medium ${activeId === row.id ? "bg-accent text-accent-foreground" : "bg-card"}`}>
                    <Link to="/students/$studentId" params={{ studentId: row.student_id }} className="whitespace-nowrap hover:text-primary hover:underline">{row.students ? `${row.students.last_name}, ${row.students.first_name}` : "—"}</Link>
                  </td>
                  <td className="bg-accent/60">
                    <Select value={row.status} onValueChange={(status) => setStatus.mutate({ row, status })} disabled={setStatus.isPending}>
                      <SelectTrigger
                        aria-label={`Attendance for ${row.students?.first_name ?? "pupil"} ${row.students?.last_name ?? ""}: ${row.status}`}
                        className={`mis-mark-cell p-0 [&>svg]:hidden ${statusTone(row.status)} ${activeId === row.id ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""}`}
                        onFocus={() => setActiveId(row.id)}
                        data-detention-mark={index}
                        onKeyDown={(event) => {
                          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                          const next = document.querySelector<HTMLButtonElement>(`[data-detention-mark="${index + (event.key === "ArrowDown" ? 1 : -1)}"]`);
                          if (next) { event.preventDefault(); event.stopPropagation(); next.focus(); next.scrollIntoView({ block: "nearest" }); }
                        }}
                      >{statusMark(row.status)}</SelectTrigger>
                      <SelectContent>{DETENTION_STATUSES.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent>
                    </Select>
                  </td>
                  <td className="whitespace-nowrap">{row.students?.year_group ?? "—"}</td>
                  <td className="whitespace-nowrap">{row.status}</td>
                  <td className="min-w-40 max-w-80 break-words">{row.reason ?? "—"}{row.escalated_from_id && <Badge variant="destructive" className="ml-2">Escalated</Badge>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="py-6 text-sm text-muted-foreground">{search.trim() ? "No pupils match your search." : `No pupils assigned to ${type.toLowerCase()} detention on this date.`}</p>}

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
