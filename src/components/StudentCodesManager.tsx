import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StudentPicker } from "@/components/StudentPicker";
import { fullName, studentsQuery } from "@/lib/mis";
import { codeAssignmentsQuery, studentCodesQuery } from "@/lib/studentCodes";

/** Admin: create pupil codes (e.g. M = Medication) and assign them to pupils. */
export function StudentCodesManager() {
  const qc = useQueryClient();
  const codes = useQuery(studentCodesQuery);
  const assignments = useQuery(codeAssignmentsQuery);
  const students = useQuery(studentsQuery);
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [pupil, setPupil] = useState("");

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["student-codes"] });
    qc.invalidateQueries({ queryKey: ["student-code-assignments"] });
  };
  const onError = (e: Error) => toast.error(e.message);

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("student_codes").insert({ code: code.trim().toUpperCase(), label: label.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Code created");
      setCode("");
      setLabel("");
      refresh();
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("student_codes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });
  const toggle = useMutation({
    mutationFn: async ({ codeId, on }: { codeId: string; on: boolean }) => {
      const q = supabase.from("student_code_assignments");
      const { error } = on
        ? await q.insert({ student_id: pupil, code_id: codeId })
        : await q.delete().eq("student_id", pupil).eq("code_id", codeId);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const pupilCodes = new Set((assignments.data?.[pupil] ?? []).map((c) => c.id));
  const byStudent = Object.entries(assignments.data ?? {});
  const studentName = (id: string) => {
    const s = students.data?.find((x) => x.id === id);
    return s ? fullName(s) : "Unknown pupil";
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-card">
        <h3 className="text-sm font-semibold">Codes</h3>
        <ul className="space-y-2">
          {(codes.data ?? []).map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <Badge variant="outline" className="border-primary text-primary">{c.code}</Badge>
              <span className="flex-1 text-sm">{c.label}</span>
              <Button size="icon" variant="ghost" aria-label={`Delete ${c.code}`} onClick={() => remove.mutate(c.id)}>
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
        <div className="flex items-end gap-2">
          <div className="w-24 space-y-1">
            <Label className="text-xs">Code</Label>
            <Input maxLength={4} value={code} onChange={(e) => setCode(e.target.value)} placeholder="M" />
          </div>
          <div className="flex-1 space-y-1">
            <Label className="text-xs">Meaning</Label>
            <Input maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Medication" />
          </div>
          <Button onClick={() => create.mutate()} disabled={!code.trim() || !label.trim() || create.isPending}>
            <Plus className="size-4" /> Add
          </Button>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-card">
        <h3 className="text-sm font-semibold">Give codes to a pupil</h3>
        <StudentPicker students={students.data ?? []} value={pupil} onChange={setPupil} />
        {pupil && (
          <div className="flex flex-wrap gap-2">
            {(codes.data ?? []).map((c) => {
              const on = pupilCodes.has(c.id);
              return (
                <Button
                  key={c.id}
                  size="sm"
                  variant={on ? "default" : "outline"}
                  onClick={() => toggle.mutate({ codeId: c.id, on: !on })}
                >
                  {c.code} · {c.label}
                </Button>
              );
            })}
          </div>
        )}
        <div className="border-t border-border pt-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Pupils with codes</p>
          {byStudent.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
          <ul className="space-y-1">
            {byStudent.map(([sid, cs]) => (
              <li key={sid} className="flex flex-wrap items-center gap-1 text-sm">
                <button type="button" className="mr-1 hover:underline" onClick={() => setPupil(sid)}>
                  {studentName(sid)}
                </button>
                {cs.map((c) => (
                  <Badge key={c.id} variant="outline" className="border-primary text-primary">
                    {c.code}
                    <X className="ml-1 size-3 cursor-pointer" onClick={() => { setPupil(sid); supabase.from("student_code_assignments").delete().eq("student_id", sid).eq("code_id", c.id).then(refresh); }} />
                  </Badge>
                ))}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
