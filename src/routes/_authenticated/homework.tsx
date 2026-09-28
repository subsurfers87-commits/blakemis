import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { BookOpen, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  classRosterQuery,
  classesQuery,
  fullName,
  today,
  type HomeworkAssignment,
  type HomeworkSubmission,
} from "@/lib/mis";
import { useAuth } from "@/lib/useAuth";

export const Route = createFileRoute("/_authenticated/homework")({
  head: () => ({
    meta: [
      { title: "Homework — VerdantMIS" },
      { name: "description", content: "Set homework, track submissions and grade with feedback." },
      { property: "og:title", content: "Homework — VerdantMIS" },
      { property: "og:description", content: "Set homework, track submissions and grade with feedback." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: HomeworkPage,
});

const STATUSES = ["Pending", "Submitted", "Late", "Graded"];

function HomeworkPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const classes = useQuery(classesQuery);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    class_id: "",
    title: "",
    description: "",
    issue_date: today(),
    due_date: today(),
    duration_mins: "30",
    max_marks: "20",
    attachment_url: "",
  });

  const assignments = useQuery({
    queryKey: ["homework"],
    queryFn: async (): Promise<HomeworkAssignment[]> => {
      const { data, error } = await supabase
        .from("homework_assignments")
        .select("*")
        .order("due_date", { ascending: true });
      if (error) throw error;
      return (data ?? []) as HomeworkAssignment[];
    },
  });

  const active = assignments.data?.find((a) => a.id === activeId) ?? null;
  const roster = useQuery(classRosterQuery(active?.class_id ?? null));

  const submissions = useQuery({
    queryKey: ["submissions", activeId],
    enabled: !!activeId,
    queryFn: async (): Promise<HomeworkSubmission[]> => {
      const { data, error } = await supabase
        .from("homework_submissions")
        .select("*")
        .eq("assignment_id", activeId!);
      if (error) throw error;
      return (data ?? []) as HomeworkSubmission[];
    },
  });

  const createAssignment = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("homework_assignments").insert({
        class_id: draft.class_id,
        teacher_id: user?.id ?? null,
        title: draft.title,
        description: draft.description || null,
        issue_date: draft.issue_date,
        due_date: draft.due_date,
        duration_mins: draft.duration_mins ? Number(draft.duration_mins) : null,
        max_marks: draft.max_marks ? Number(draft.max_marks) : null,
        attachment_url: draft.attachment_url || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Homework set");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["homework"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const upsertSubmission = useMutation({
    mutationFn: async (payload: {
      student_id: string;
      status?: string;
      grade?: string;
      feedback_notes?: string;
    }) => {
      const existing = submissions.data?.find((s) => s.student_id === payload.student_id);
      const row = {
        assignment_id: activeId!,
        student_id: payload.student_id,
        status: payload.status ?? existing?.status ?? "Pending",
        grade:
          payload.grade !== undefined
            ? payload.grade === ""
              ? null
              : Number(payload.grade)
            : (existing?.grade ?? null),
        feedback_notes: payload.feedback_notes ?? existing?.feedback_notes ?? null,
        submission_date:
          (payload.status ?? existing?.status) === "Pending"
            ? null
            : (existing?.submission_date ?? new Date().toISOString()),
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase
        .from("homework_submissions")
        .upsert(row, { onConflict: "assignment_id,student_id" });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["submissions", activeId] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const createDialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={!classes.data?.length}>
          <Plus className="size-4" /> Set homework
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New assignment</DialogTitle>
          <DialogDescription>Pupils and parents see this on their homework planner.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Class</Label>
            <Select value={draft.class_id} onValueChange={(v) => setDraft((d) => ({ ...d, class_id: v }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {(classes.data ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.class_code} — {c.subject}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Title</Label>
            <Input
              maxLength={120}
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Description</Label>
            <Textarea
              maxLength={2000}
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Issue date</Label>
            <Input
              type="date"
              value={draft.issue_date}
              onChange={(e) => setDraft((d) => ({ ...d, issue_date: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Due date</Label>
            <Input
              type="date"
              value={draft.due_date}
              onChange={(e) => setDraft((d) => ({ ...d, due_date: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Duration (mins)</Label>
            <Input
              type="number"
              min={5}
              value={draft.duration_mins}
              onChange={(e) => setDraft((d) => ({ ...d, duration_mins: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Max marks</Label>
            <Input
              type="number"
              min={1}
              value={draft.max_marks}
              onChange={(e) => setDraft((d) => ({ ...d, max_marks: e.target.value }))}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Resource link</Label>
            <Input
              type="url"
              placeholder="https://…"
              value={draft.attachment_url}
              onChange={(e) => setDraft((d) => ({ ...d, attachment_url: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={() => createAssignment.mutate()}
            disabled={!draft.class_id || !draft.title || createAssignment.isPending}
          >
            Set homework
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <PageHeader title="Homework" subtitle="Assignments, submission tracker and markbook" actions={createDialog} />

      <div className="p-4 lg:p-6">
        {!classes.data?.length ? (
          <EmptyState
            icon={BookOpen}
            title="No classes to set homework for"
            description="Create a class and enrol students, then you can set and grade homework."
            actions={
              <Button asChild>
                <Link to="/classes">Create a class</Link>
              </Button>
            }
          />
        ) : !assignments.data?.length ? (
          <EmptyState
            icon={BookOpen}
            title="No homework set yet"
            description="Create your first assignment with a due date, duration and max marks."
            actions={<Button onClick={() => setOpen(true)}>Create assignment</Button>}
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
            <div className="space-y-2">
              {assignments.data.map((a) => {
                const cls = classes.data?.find((c) => c.id === a.class_id);
                const overdue = a.due_date < today();
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setActiveId(a.id)}
                    className={`w-full rounded-lg border bg-card p-3 text-left shadow-card transition-colors ${
                      activeId === a.id ? "border-primary" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{a.title}</p>
                      <Badge variant={overdue ? "destructive" : a.due_date === today() ? "default" : "secondary"}>
                        {overdue ? "Overdue" : a.due_date === today() ? "Due today" : a.due_date}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {cls?.class_code} · {a.duration_mins ?? "—"} mins · {a.max_marks ?? "—"} marks
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg border border-border bg-card shadow-card">
              {!active ? (
                <p className="p-6 text-sm text-muted-foreground">
                  Select an assignment to see the submission tracker.
                </p>
              ) : (
                <>
                  <div className="border-b border-border px-4 py-3">
                    <h2 className="text-sm font-semibold">{active.title}</h2>
                    <p className="text-xs text-muted-foreground">
                      Issued {active.issue_date} · due {active.due_date}
                      {active.attachment_url && (
                        <>
                          {" · "}
                          <a
                            className="text-primary underline"
                            href={active.attachment_url}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            Resource
                          </a>
                        </>
                      )}
                    </p>
                    {active.description && <p className="mt-2 text-sm">{active.description}</p>}
                  </div>
                  {roster.data?.length ? (
                    <div className="overflow-x-auto">
                      <table className="mis-grid">
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th>Status</th>
                            <th>Grade</th>
                            <th>Feedback</th>
                          </tr>
                        </thead>
                        <tbody>
                          {roster.data.map((s) => {
                            const sub = submissions.data?.find((x) => x.student_id === s.id);
                            return (
                              <tr key={s.id}>
                                <td className="font-medium">{fullName(s)}</td>
                                <td>
                                  <Select
                                    value={sub?.status ?? "Pending"}
                                    onValueChange={(v) =>
                                      upsertSubmission.mutate({ student_id: s.id, status: v })
                                    }
                                  >
                                    <SelectTrigger className="h-8 w-32">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {STATUSES.map((st) => (
                                        <SelectItem key={st} value={st}>
                                          {st}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </td>
                                <td>
                                  <Input
                                    className="h-8 w-20"
                                    type="number"
                                    min={0}
                                    max={active.max_marks ?? 100}
                                    defaultValue={sub?.grade ?? ""}
                                    onBlur={(e) =>
                                      upsertSubmission.mutate(
                                        e.target.value
                                          ? {
                                              student_id: s.id,
                                              grade: e.target.value,
                                              status: "Graded",
                                            }
                                          : { student_id: s.id, grade: "" },
                                      )
                                    }

                                  />
                                </td>
                                <td>
                                  <Input
                                    className="h-8"
                                    maxLength={500}
                                    placeholder="Feedback comment"
                                    defaultValue={sub?.feedback_notes ?? ""}
                                    onBlur={(e) =>
                                      upsertSubmission.mutate({
                                        student_id: s.id,
                                        feedback_notes: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="p-6 text-sm text-muted-foreground">
                      No students enrolled in this class yet.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
