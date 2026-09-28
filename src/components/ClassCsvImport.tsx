import { useState } from "react";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SchoolClass, Student } from "@/lib/mis";

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(cur);
      cur = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else cur += ch;
  }
  if (cur || row.length) {
    row.push(cur);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, "");

type Plan = {
  code: string;
  subject: string;
  room: string;
  year: string;
  existingId: string | null;
  studentIds: Set<string>;
};

export function ClassCsvImport({
  students,
  classes,
  teacherId,
  onDone,
}: {
  students: Student[];
  classes: SchoolClass[];
  teacherId: string | null;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File) {
    const rows = parseCsv(await file.text());
    const header = (rows[0] ?? []).map(norm);
    const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
    const iCode = col("classcode", "class", "code");
    const iSubj = col("subject");
    const iRoom = col("room", "roomnum", "roomnumber");
    const iYear = col("yeargroup", "year");
    const iAdm = col("admissionnum", "admissionno", "admissionnumber", "admission", "upn");
    const iFirst = col("firstname", "forename", "first");
    const iLast = col("lastname", "surname", "last");
    const errs: string[] = [];
    if (iCode < 0) errs.push("Missing a 'Class code' column.");
    if (iAdm < 0 && (iFirst < 0 || iLast < 0))
      errs.push("Need an 'Admission no.' column or both 'First name' and 'Last name' columns.");
    if (errs.length) {
      setErrors(errs);
      setPlans([]);
      return;
    }
    const map = new Map<string, Plan>();
    rows.slice(1).forEach((r, idx) => {
      const line = idx + 2;
      const code = (r[iCode] ?? "").trim();
      if (!code) return errs.push(`Row ${line}: no class code.`);
      const adm = iAdm >= 0 ? (r[iAdm] ?? "").trim() : "";
      const first = iFirst >= 0 ? (r[iFirst] ?? "").trim() : "";
      const last = iLast >= 0 ? (r[iLast] ?? "").trim() : "";
      let matches: Student[] = [];
      if (adm) matches = students.filter((s) => (s.admission_num ?? "").trim().toLowerCase() === adm.toLowerCase());
      if (!matches.length && first && last)
        matches = students.filter(
          (s) => norm(s.first_name) === norm(first) && norm(s.last_name) === norm(last),
        );
      const who = [first, last].filter(Boolean).join(" ") || adm || "Unknown pupil";
      if (!matches.length) return errs.push(`Row ${line}: ${who} is not on roll.`);
      if (matches.length > 1)
        return errs.push(`Row ${line}: ${who} matches more than one pupil — add an admission number.`);
      let plan = map.get(code.toLowerCase());
      if (!plan) {
        const existing = classes.find((c) => c.class_code.toLowerCase() === code.toLowerCase());
        plan = {
          code,
          subject: existing?.subject ?? (iSubj >= 0 ? (r[iSubj] ?? "").trim() : ""),
          room: iRoom >= 0 ? (r[iRoom] ?? "").trim() : "",
          year: iYear >= 0 ? (r[iYear] ?? "").trim() : "",
          existingId: existing?.id ?? null,
          studentIds: new Set(),
        };
        map.set(code.toLowerCase(), plan);
      }
      if (!plan.subject && iSubj >= 0) plan.subject = (r[iSubj] ?? "").trim();
      plan.studentIds.add(matches[0]!.id);
      return undefined;
    });
    const ok: Plan[] = [];
    for (const p of map.values()) {
      if (!p.existingId && !p.subject) errs.push(`Class ${p.code}: new class needs a subject.`);
      else ok.push(p);
    }
    setErrors(errs);
    setPlans(ok);
  }

  async function runImport() {
    setBusy(true);
    try {
      let enrolled = 0;
      for (const p of plans) {
        let id = p.existingId;
        if (!id) {
          const { data, error } = await supabase
            .from("classes")
            .insert({
              class_code: p.code,
              subject: p.subject,
              room_num: p.room || null,
              year_group: p.year || null,
              teacher_id: teacherId,
            })
            .select("id")
            .single();
          if (error) throw error;
          id = data.id;
        }
        const { data: have } = await supabase
          .from("class_enrolments")
          .select("student_id")
          .eq("class_id", id);
        const already = new Set((have ?? []).map((h) => h.student_id));
        const rows = [...p.studentIds]
          .filter((s) => !already.has(s))
          .map((student_id) => ({ class_id: id!, student_id }));
        if (rows.length) {
          const { error } = await supabase.from("class_enrolments").insert(rows);
          if (error) throw error;
          enrolled += rows.length;
        }
      }
      toast.success(`Imported ${plans.length} classes, ${enrolled} new enrolments`);
      setOpen(false);
      setPlans([]);
      setErrors([]);
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Upload className="size-4" /> Import classes CSV
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import classes from CSV</DialogTitle>
            <DialogDescription>
              One row per pupil. Columns: Class code, Subject, Room, Year group, Admission no., First
              name, Last name. Pupils must already be on roll.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
          {errors.length > 0 && (
            <div className="max-h-40 overflow-y-auto rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
              <p className="mb-1 font-semibold">{errors.length} problem(s) — these rows will be skipped:</p>
              <ul className="list-disc pl-5">
                {errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {plans.length > 0 && (
            <table className="mis-grid">
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Pupils</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.code}>
                    <td className="font-medium">{p.code}</td>
                    <td>{p.subject}</td>
                    <td>{p.existingId ? "Existing" : "New"}</td>
                    <td>{p.studentIds.size}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <DialogFooter>
            <Button onClick={runImport} disabled={!plans.length || busy}>
              Import {plans.length} classes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
