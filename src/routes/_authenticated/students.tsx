import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Upload, UserPlus, Users, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { HOUSES, fullName, studentsQuery, type Student } from "@/lib/mis";
import { BulkLoginsButton } from "@/components/BulkLoginsButton";
import { YearGroupsButton } from "@/components/YearGroupsButton";

export const Route = createFileRoute("/_authenticated/students")({
  head: () => ({
    meta: [
      { title: "Students — BlakeMIS" },
      { name: "description", content: "Student roll, profiles and CSV bulk import." },
      { property: "og:title", content: "Students — BlakeMIS" },
      { property: "og:description", content: "Student roll, profiles and CSV bulk import." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StudentsPage,
});

const CSV_FIELDS = [
  { key: "first_name", label: "First name", required: true },
  { key: "last_name", label: "Last name", required: true },
  { key: "dob", label: "Date of birth (YYYY-MM-DD)" },
  { key: "gender", label: "Gender" },
  { key: "year_group", label: "Year group" },
  { key: "roll_group", label: "Tutor / roll group" },
  { key: "admission_num", label: "Admission no." },
  { key: "house", label: "House" },
  { key: "parent_contact", label: "Parent contact" },
] as const;

type FieldKey = (typeof CSV_FIELDS)[number]["key"];

type NewStudent = {
  first_name?: string;
  last_name?: string;
  dob?: string;
  gender?: string;
  year_group?: string;
  roll_group?: string;
  admission_num?: string;
  house?: string;
  parent_contact?: string;
  medical_notes?: string;
};


function parseCsv(text: string): string[][] {
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const cells: string[] = [];
      let cur = "";
      let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (quoted && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else quoted = !quoted;
        } else if (ch === "," && !quoted) {
          cells.push(cur.trim());
          cur = "";
        } else cur += ch;
      }
      cells.push(cur.trim());
      return cells;
    });
}

type SortKey = "name" | "admission_num" | "year_group" | "roll_group" | "house" | "dob";
const SORT_COLS: { key: SortKey; label: string }[] = [
  { key: "name", label: "Student" },
  { key: "admission_num", label: "Adm. no" },
  { key: "year_group", label: "Year" },
  { key: "roll_group", label: "Tutor" },
  { key: "house", label: "House" },
  { key: "dob", label: "DOB" },
];

function StudentsPage() {
  const qc = useQueryClient();
  const students = useQuery(studentsQuery);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortAsc, setSortAsc] = useState(true);
  const toggleSort = (k: SortKey) => {
    if (k === sortKey) setSortAsc((a) => !a);
    else {
      setSortKey(k);
      setSortAsc(true);
    }
  };
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [draft, setDraft] = useState<NewStudent>({});

  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  const addStudent = useMutation({
    mutationFn: async (payload: NewStudent) => {
      const { error } = await supabase.from("students").insert({
        first_name: payload.first_name ?? "",
        last_name: payload.last_name ?? "",
        dob: payload.dob || null,
        gender: payload.gender || null,
        year_group: payload.year_group || null,
        roll_group: payload.roll_group || null,
        admission_num: payload.admission_num || null,
        house: payload.house || null,
        parent_contact: payload.parent_contact || null,
        medical_notes: payload.medical_notes || null,
        media_consent: true,
      });
      if (error) throw error;
    },

    onSuccess: () => {
      toast.success("Student added");
      setAddOpen(false);
      setDraft({});
      qc.invalidateQueries({ queryKey: ["students"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeStudent = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("students").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Student removed");
      qc.invalidateQueries({ queryKey: ["students"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const runImport = useMutation({
    mutationFn: async () => {
      const header = csvRows[0] ?? [];
      const body = csvRows.slice(1).filter((r) => r.some((c) => c));
      const rows = body.map((row) => {
        const rec: Partial<Record<FieldKey, string | null>> = {};
        for (const field of CSV_FIELDS) {
          const col = mapping[field.key];
          const idx = col ? header.indexOf(col) : -1;
          rec[field.key] = idx >= 0 ? row[idx] || null : null;
        }
        return rec;
      });
      const invalid = rows.filter((r) => !r["first_name"] || !r["last_name"]);
      if (invalid.length) throw new Error(`${invalid.length} row(s) missing a first or last name`);
      const { error } = await supabase.from("students").insert(
        rows.map((r) => ({
          first_name: r["first_name"] ?? "",
          last_name: r["last_name"] ?? "",
          dob: r["dob"] ?? null,
          gender: r["gender"] ?? null,
          year_group: r["year_group"] ?? null,
          roll_group: r["roll_group"] ?? null,
          admission_num: r["admission_num"] ?? null,
          house: r["house"] ?? null,
          parent_contact: r["parent_contact"] ?? null,
        })),
      );
      if (error) throw error;
      return rows.length;
    },

    onSuccess: (count) => {
      toast.success(`${count} students imported`);
      setImportOpen(false);
      setCsvRows([]);
      setMapping({});
      qc.invalidateQueries({ queryKey: ["students"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const onFile = async (file: File) => {
    const rows = parseCsv(await file.text());
    setCsvRows(rows);
    const header = rows[0] ?? [];
    const auto: Record<string, string> = {};
    for (const field of CSV_FIELDS) {
      const hit = header.find(
        (h) => h.toLowerCase().replace(/[^a-z]/g, "") === field.key.replace(/[^a-z]/g, ""),
      );
      if (hit) auto[field.key] = hit;
    }
    setMapping(auto);
  };

  const filtered = (students.data ?? [])
    .filter((s) =>
      `${s.first_name} ${s.last_name} ${s.admission_num ?? ""}`.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) => {
      const va = sortKey === "name" ? fullName(a) : (a[sortKey] ?? "");
      const vb = sortKey === "name" ? fullName(b) : (b[sortKey] ?? "");
      if (!va && vb) return 1;
      if (va && !vb) return -1;
      const r = String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: "base" });
      return sortAsc ? r : -r;
    });

  return (
    <>
      <PageHeader
        title="Students"
        subtitle={`${students.data?.length ?? 0} on roll`}
        actions={
          <>
            {!!students.data?.length && (
              <BulkLoginsButton
                students={students.data}
                onDone={() => qc.invalidateQueries({ queryKey: ["students"] })}
              />
            )}
            {!!students.data?.length && (
              <YearGroupsButton
                students={students.data}
                onDone={() => qc.invalidateQueries({ queryKey: ["students"] })}
              />
            )}
            <Dialog open={importOpen} onOpenChange={setImportOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Upload className="size-4" /> Import via CSV
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Bulk student import</DialogTitle>
                  <DialogDescription>
                    Upload a CSV, map the columns, then validate and import.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <Input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onFile(f);
                    }}
                  />
                  {csvRows.length > 1 && (
                    <>
                      <p className="text-sm text-muted-foreground">
                        {csvRows.length - 1} data row(s) detected. Map your columns:
                      </p>
                      <div className="grid max-h-72 gap-3 overflow-y-auto sm:grid-cols-2">
                        {CSV_FIELDS.map((field) => (
                          <div key={field.key} className="space-y-1">
                            <Label className="text-xs">
                              {field.label}
                              {"required" in field && field.required ? " *" : ""}
                            </Label>
                            <Select
                              value={mapping[field.key] ?? "__none"}
                              onValueChange={(v) =>
                                setMapping((m) => ({ ...m, [field.key]: v === "__none" ? "" : v }))
                              }
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Not mapped" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__none">Not mapped</SelectItem>
                                {(csvRows[0] ?? []).map((h) => (
                                  <SelectItem key={h} value={h}>
                                    {h}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <DialogFooter>
                  <Button
                    onClick={() => runImport.mutate()}
                    disabled={
                      csvRows.length < 2 ||
                      !mapping["first_name"] ||
                      !mapping["last_name"] ||
                      runImport.isPending
                    }

                  >
                    {runImport.isPending ? "Importing…" : "Validate & import"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={addOpen} onOpenChange={setAddOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="size-4" /> Add student
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>New student</DialogTitle>
                  <DialogDescription>Enter the pupil's core details.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 sm:grid-cols-2">
                  {CSV_FIELDS.map((field) => (
                    <div key={field.key} className="space-y-1">
                      <Label className="text-xs">
                        {field.label}
                        {"required" in field && field.required ? " *" : ""}
                      </Label>
                      {field.key === "house" ? (
                        <Select
                          value={draft.house ?? ""}
                          onValueChange={(v) => setDraft((d) => ({ ...d, house: v }))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select house" />
                          </SelectTrigger>
                          <SelectContent>
                            {HOUSES.map((h) => (
                              <SelectItem key={h} value={h}>
                                {h}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          type={field.key === "dob" ? "date" : "text"}
                          value={draft[field.key] ?? ""}
                          onChange={(e) => setDraft((d) => ({ ...d, [field.key]: e.target.value }))}
                        />
                      )}
                    </div>
                  ))}
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs">Medical / safeguarding notes</Label>
                    <Textarea
                      value={draft.medical_notes ?? ""}
                      onChange={(e) => setDraft((d) => ({ ...d, medical_notes: e.target.value }))}
                      placeholder="e.g. severe nut allergy — EpiPen in office"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    onClick={() => addStudent.mutate(draft)}
                    disabled={!draft.first_name || !draft.last_name || addStudent.isPending}
                  >
                    Save student
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        }
      />

      <div className="space-y-4 p-4 lg:p-6">
        {students.data?.length ? (
          <>
            <Input
              placeholder="Search by name or admission number"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-sm"
            />
            <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
              <table className="mis-grid">
                <thead>
                  <tr>
                    {SORT_COLS.map((c) => (
                      <th key={c.key}>
                        <button
                          type="button"
                          onClick={() => toggleSort(c.key)}
                          className="inline-flex items-center gap-1 font-semibold hover:text-primary"
                        >
                          {c.label}
                          {sortKey === c.key ? (sortAsc ? " ▲" : " ▼") : ""}
                        </button>
                      </th>
                    ))}
                    <th>Flags</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s: Student) => (
                    <tr key={s.id}>
                      <td className="font-medium"><Link to="/students/$studentId" params={{ studentId: s.id }} className="text-primary hover:underline">{fullName(s)}</Link></td>
                      <td>{s.admission_num ?? "—"}</td>
                      <td>{s.year_group ?? "—"}</td>
                      <td>{s.roll_group ?? "—"}</td>
                      <td>{s.house ?? "—"}</td>
                      <td>{s.dob ?? "—"}</td>
                      <td className="space-x-1">
                        {s.user_id && <Badge variant="outline">Login</Badge>}
                        {s.medical_notes && <Badge variant="destructive">Medical</Badge>}
                        {!s.media_consent && <Badge variant="secondary">No media</Badge>}
                      </td>
                      <td>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Remove student"
                          onClick={() => removeStudent.mutate(s.id)}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <EmptyState
            icon={Users}
            title="No students on roll yet"
            description="Add a pupil manually or import your whole roll from a CSV file with column mapping and validation."
            actions={
              <>
                <Button onClick={() => setImportOpen(true)} variant="outline">
                  <Upload className="size-4" /> Import via CSV
                </Button>
                <Button onClick={() => setAddOpen(true)}>
                  <UserPlus className="size-4" /> Add new student
                </Button>
              </>
            }
          />
        )}
      </div>
    </>
  );
}
