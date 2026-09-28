import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { GraduationCap, Plus, Trash2, UsersRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
import { classesQuery, fullName, studentsQuery, type SchoolClass } from "@/lib/mis";
import { useAuth } from "@/lib/useAuth";
import { ClassCsvImport } from "@/components/ClassCsvImport";

export const Route = createFileRoute("/_authenticated/classes")({
  head: () => ({
    meta: [
      { title: "Classes — VerdantMIS" },
      { name: "description", content: "Create teaching classes, assign rooms and enrol students." },
      { property: "og:title", content: "Classes — VerdantMIS" },
      { property: "og:description", content: "Create teaching classes, assign rooms and enrol students." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ClassesPage,
});

function ClassesPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const classes = useQuery(classesQuery);
  const students = useQuery(studentsQuery);
  const [addOpen, setAddOpen] = useState(false);
  const [enrolFor, setEnrolFor] = useState<SchoolClass | null>(null);
  const [draft, setDraft] = useState({ class_code: "", subject: "", room_num: "", year_group: "" });

  const staff = useQuery({
    queryKey: ["staff-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id,full_name,email");
      if (error) throw error;
      return data ?? [];
    },
  });

  const counts = useQuery({
    queryKey: ["enrolment-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("class_enrolments").select("class_id");
      if (error) throw error;
      const map: Record<string, number> = {};
      for (const r of data ?? []) map[r.class_id] = (map[r.class_id] ?? 0) + 1;
      return map;
    },
  });

  const enrolled = useQuery({
    queryKey: ["enrolled-ids", enrolFor?.id],
    enabled: !!enrolFor,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("class_enrolments")
        .select("student_id")
        .eq("class_id", enrolFor!.id);
      if (error) throw error;
      return new Set((data ?? []).map((r) => r.student_id));
    },
  });

  const addClass = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("classes").insert({
        class_code: draft.class_code,
        subject: draft.subject,
        room_num: draft.room_num || null,
        year_group: draft.year_group || null,
        teacher_id: user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Class created");
      setAddOpen(false);
      setDraft({ class_code: "", subject: "", room_num: "", year_group: "" });
      qc.invalidateQueries({ queryKey: ["classes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setTeacher = useMutation({
    mutationFn: async ({ id, teacher_id }: { id: string; teacher_id: string | null }) => {
      const { error } = await supabase.from("classes").update({ teacher_id }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["classes"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const removeClass = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("classes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Class deleted");
      qc.invalidateQueries({ queryKey: ["classes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleEnrol = useMutation({
    mutationFn: async ({ studentId, on }: { studentId: string; on: boolean }) => {
      if (on) {
        const { error } = await supabase
          .from("class_enrolments")
          .insert({ class_id: enrolFor!.id, student_id: studentId });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("class_enrolments")
          .delete()
          .eq("class_id", enrolFor!.id)
          .eq("student_id", studentId);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["enrolled-ids", enrolFor?.id] });
      qc.invalidateQueries({ queryKey: ["enrolment-counts"] });
      qc.invalidateQueries({ queryKey: ["roster"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addDialog = (
    <Dialog open={addOpen} onOpenChange={setAddOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" /> Create class
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New teaching class</DialogTitle>
          <DialogDescription>Give the class a code, subject and room.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs">Class code *</Label>
            <Input
              placeholder="10B/Ma1"
              value={draft.class_code}
              onChange={(e) => setDraft((d) => ({ ...d, class_code: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Subject *</Label>
            <Input
              placeholder="Mathematics"
              value={draft.subject}
              onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Room</Label>
            <Input
              placeholder="Room 12"
              value={draft.room_num}
              onChange={(e) => setDraft((d) => ({ ...d, room_num: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Year group</Label>
            <Input
              placeholder="10"
              value={draft.year_group}
              onChange={(e) => setDraft((d) => ({ ...d, year_group: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={() => addClass.mutate()}
            disabled={!draft.class_code || !draft.subject || addClass.isPending}
          >
            Save class
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <PageHeader
        title="Classes"
        subtitle={`${classes.data?.length ?? 0} teaching classes`}
        actions={
          <div className="flex gap-2">
            <ClassCsvImport
              students={students.data ?? []}
              classes={classes.data ?? []}
              teacherId={user?.id ?? null}
              onDone={() => {
                qc.invalidateQueries({ queryKey: ["classes"] });
                qc.invalidateQueries({ queryKey: ["enrolment-counts"] });
                qc.invalidateQueries({ queryKey: ["roster"] });
              }}
            />
            {addDialog}
          </div>
        }
      />

      <div className="p-4 lg:p-6">
        {classes.data?.length ? (
          <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
            <table className="mis-grid">
              <thead>
                <tr>
                  <th>Class code</th>
                  <th>Subject</th>
                  <th>Room</th>
                  <th>Year</th>
                  <th>Teacher</th>
                  <th>Students</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {classes.data.map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium">{c.class_code}</td>
                    <td>{c.subject}</td>
                    <td>{c.room_num ?? "—"}</td>
                    <td>{c.year_group ?? "—"}</td>
                    <td>
                      <Select
                        value={c.teacher_id ?? "__none"}
                        onValueChange={(v) =>
                          setTeacher.mutate({ id: c.id, teacher_id: v === "__none" ? null : v })
                        }
                      >
                        <SelectTrigger className="h-8 w-44">
                          <SelectValue placeholder="Unassigned" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none">Unassigned</SelectItem>
                          {(staff.data ?? []).map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.full_name || p.email}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td>{counts.data?.[c.id] ?? 0}</td>
                    <td className="whitespace-nowrap">
                      <Button variant="outline" size="sm" onClick={() => setEnrolFor(c)}>
                        <UsersRound className="size-4" /> Enrol
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete class"
                        onClick={() => removeClass.mutate(c.id)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={GraduationCap}
            title="No classes created yet"
            description="Create your first teaching class, then enrol students so registers, homework and seating plans have a roster."
            actions={<Button onClick={() => setAddOpen(true)}>Create class</Button>}
          />
        )}
      </div>

      <Dialog open={!!enrolFor} onOpenChange={(o) => !o && setEnrolFor(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Enrol students — {enrolFor?.class_code}</DialogTitle>
            <DialogDescription>Tick the pupils taught in this class.</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-1 overflow-y-auto">
            {(students.data ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">
                No students on roll yet — add students first.
              </p>
            )}
            {(students.data ?? []).map((s) => {
              const on = enrolled.data?.has(s.id) ?? false;
              return (
                <label
                  key={s.id}
                  className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
                >
                  <Checkbox
                    checked={on}
                    onCheckedChange={(v) => toggleEnrol.mutate({ studentId: s.id, on: !!v })}
                  />
                  <span>{fullName(s)}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{s.year_group ?? ""}</span>
                </label>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
