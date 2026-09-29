import { useState } from "react";
import { toast } from "sonner";
import { Download, Upload } from "lucide-react";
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
import type { SchoolClass } from "@/lib/mis";
import { PERIODS } from "@/lib/mis";
import { DAYS, parseDay, parsePeriod, roomKey, type PlannedSlot, type TimetableSlot } from "@/lib/timetableBuild";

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

const EXAMPLE = [
  "Class code,Day,Period,Room",
  "7A/Ma1,Monday,P1,12",
  "7A/Ma1,Wednesday,P3,12",
  "8B/En2,Tue,P2,",
].join("\n");

function downloadExample() {
  const blob = new Blob([EXAMPLE], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "timetable-example.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function TimetableCsvImport({
  classes,
  existing,
  onDone,
}: {
  classes: SchoolClass[];
  existing: TimetableSlot[];
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<PlannedSlot[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const label = (id: string) => classes.find((c) => c.id === id)?.class_code ?? "—";

  async function handleFile(file: File) {
    const parsed = parseCsv(await file.text());
    const header = (parsed[0] ?? []).map(norm);
    const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
    const iCode = col("classcode", "class", "code");
    const iDay = col("day", "dayofweek", "weekday");
    const iPeriod = col("period", "periodnum", "periodnumber", "lesson");
    const iRoom = col("room", "roomnum", "roomnumber");
    const errs: string[] = [];
    if (iCode < 0) errs.push("Missing a 'Class code' column.");
    if (iDay < 0) errs.push("Missing a 'Day' column.");
    if (iPeriod < 0) errs.push("Missing a 'Period' column.");
    if (errs.length) {
      setErrors(errs);
      setRows([]);
      return;
    }

    const rooms = new Set<string>();
    const taken = new Set<string>();
    for (const s of existing) {
      if (s.room) rooms.add(roomKey(s.day_of_week, s.period_num, s.room));
      taken.add(`${s.class_id}|${s.day_of_week}|${s.period_num}`);
    }

    const ok: PlannedSlot[] = [];
    parsed.slice(1).forEach((r, idx) => {
      const line = idx + 2;
      const code = (r[iCode] ?? "").trim();
      if (!code) {
        errs.push(`Row ${line}: no class code.`);
        return;
      }
      const cls = classes.find((c) => norm(c.class_code) === norm(code));
      if (!cls) {
        errs.push(`Row ${line}: class ${code} not found — create it first, or import classes.`);
        return;
      }
      const day = parseDay(r[iDay] ?? "");
      if (!day) {
        errs.push(`Row ${line}: day "${(r[iDay] ?? "").trim()}" not recognised.`);
        return;
      }
      const period = parsePeriod(r[iPeriod] ?? "");
      if (!period) {
        errs.push(`Row ${line}: period "${(r[iPeriod] ?? "").trim()}" not recognised.`);
        return;
      }
      const room = ((iRoom >= 0 ? r[iRoom] : "") ?? "").trim() || cls.room_num || "";
      const dup = `${cls.id}|${day}|${period}`;
      if (taken.has(dup)) {
        errs.push(`Row ${line}: ${code} is already on the timetable at that time — skipped.`);
        return;
      }
      if (room && rooms.has(roomKey(day, period, room))) {
        errs.push(`Row ${line}: room ${room} is already in use on ${DAYS[day - 1]} ${
          PERIODS.find((p) => p.num === period)?.label ?? period
        }.`);
        return;
      }
      taken.add(dup);
      if (room) rooms.add(roomKey(day, period, room));
      ok.push({ class_id: cls.id, day_of_week: day, period_num: period, room: room || null });
    });

    setErrors(errs);
    setRows(ok);
  }

  async function runImport() {
    setBusy(true);
    try {
      const { error } = await supabase
        .from("timetable_slots")
        .insert(rows.map((r) => ({ ...r, week_type: "A" })));
      if (error) throw error;
      toast.success(`Added ${rows.length} lessons to the timetable`);
      setOpen(false);
      setRows([]);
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
      <Button variant="outline" onClick={() => setOpen(true)} disabled={!classes.length}>
        <Upload className="size-4" /> Import timetable
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import timetable from CSV</DialogTitle>
            <DialogDescription>
              One row per lesson. Columns: Class code, Day, Period, Room (room optional — the
              class&apos;s own room is used if blank).
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="file"
              accept=".csv,text/csv"
              className="max-w-xs"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
              }}
            />
            <Button type="button" variant="ghost" size="sm" onClick={downloadExample}>
              <Download className="size-4" /> Download example file
            </Button>
          </div>
          {errors.length > 0 && (
            <div className="max-h-40 overflow-y-auto rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
              <p className="mb-1 font-semibold">
                {errors.length} problem(s) — these rows will be skipped:
              </p>
              <ul className="list-disc pl-5">
                {errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {rows.length > 0 && (
            <div className="max-h-64 overflow-y-auto">
              <table className="mis-grid">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Day</th>
                    <th>Period</th>
                    <th>Room</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td className="font-medium">{label(r.class_id)}</td>
                      <td>{DAYS[r.day_of_week - 1]}</td>
                      <td>{PERIODS.find((p) => p.num === r.period_num)?.label ?? r.period_num}</td>
                      <td>{r.room ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <DialogFooter>
            <Button onClick={runImport} disabled={!rows.length || busy}>
              Add {rows.length} lessons
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
