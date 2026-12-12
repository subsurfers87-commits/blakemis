import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MARK_CODES, PERIODS, type SchoolClass, type Student } from "@/lib/mis";
import type { StudentCode } from "@/lib/studentCodes";

const PRESENT = new Set(["/", "\\"]);
const OTHER_CODES = MARK_CODES.filter((m) => !["/", "\\", "L"].includes(m.code));

type Props = {
  classes: SchoolClass[];
  classId: string | null;
  onClassChange: (id: string) => void;
  currentClass: SchoolClass | null;
  teacherName: string;
  date: string;
  period: number;
  onPeriodChange: (p: number) => void;
  roster: Student[];
  codeAssignments: Record<string, StudentCode[]>;
  getMark: (studentId: string) => string | undefined;
  setMark: (studentId: string, code: string | undefined) => void;
  onSave: () => void;
  saving: boolean;
  dirty: boolean;
};

function initials(s: Student) {
  return `${s.first_name[0] ?? ""}${s.last_name[0] ?? ""}`.toUpperCase();
}

function markStyle(code: string | undefined) {
  if (!code) return "bg-muted text-muted-foreground";
  if (PRESENT.has(code)) return "bg-success text-success-foreground";
  if (code === "L") return "bg-warning text-warning-foreground";
  if (code === "N" || code === "E") return "bg-destructive text-destructive-foreground";
  return "bg-info text-info-foreground";
}

export function MobileRegister(p: Props) {
  const [setAllOpen, setSetAllOpen] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const [picking, setPicking] = useState<Student | null>(null);
  const [viewingInfo, setViewingInfo] = useState<Student | null>(null);

  const counts = p.roster.reduce(
    (a, s) => {
      const m = p.getMark(s.id);
      if (!m) return a;
      if (PRESENT.has(m)) a.present++;
      else if (m === "L") a.late++;
      else a.other++;
      return a;
    },
    { present: 0, late: 0, other: 0 },
  );
  const total = p.roster.length;

  const applyAll = (code: string) => {
    for (const s of p.roster) p.setMark(s.id, code);
    setSetAllOpen(false);
    setOtherOpen(false);
  };

  const pickingIndex = picking ? p.roster.findIndex((student) => student.id === picking.id) : -1;
  const movePupil = (offset: number) => {
    const next = p.roster[pickingIndex + offset];
    if (next) setPicking(next);
  };

  return (
    <div className="pb-24">
      <div className="border-b border-border bg-card px-4 py-4">
        <h1 className="text-xl font-semibold tracking-tight">Take Register</h1>
        <p className="text-sm text-muted-foreground">
          {new Date(p.date).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Select value={p.classId ?? ""} onValueChange={p.onClassChange}>
            <SelectTrigger><SelectValue placeholder="Class" /></SelectTrigger>
            <SelectContent>
              {p.classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.class_code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(p.period)} onValueChange={(v) => p.onPeriodChange(Number(v))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {PERIODS.map((x) => (
                <SelectItem key={x.num} value={String(x.num)}>{x.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <dl className="divide-y divide-border border-b border-border bg-card text-sm">
        {[
          ["Main Teacher", p.teacherName || "—"],
          ["Class & Tutor Group", p.currentClass ? `${p.currentClass.class_code} · ${p.currentClass.subject}` : "—"],
          ["Room", p.currentClass?.room_num || "—"],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between px-4 py-3">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-3 gap-2 p-4">
        {[
          ["Present", counts.present, "text-success"],
          ["Late", counts.late, "text-warning-foreground"],
          ["Other", counts.other, "text-info"],
        ].map(([label, n, tone]) => (
          <div key={label as string} className="rounded-lg border border-border bg-card p-3 text-center shadow-card">
            <p className={`text-2xl font-semibold ${tone}`}>
              {n}<span className="text-sm text-muted-foreground">/{total}</span>
            </p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between px-4 pb-2">
        <h2 className="text-sm font-semibold">Pupils</h2>
        <Button variant="outline" size="sm" onClick={() => setSetAllOpen(true)} disabled={!total}>
          Set All
        </Button>
      </div>

      {total === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No pupils in this class yet.</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border bg-card">
          {p.roster.map((s) => {
            const m = p.getMark(s.id);
            const codes = p.codeAssignments[s.id] ?? [];
            const hasInfo = codes.length > 0 || !!s.medical_notes;
            return (
              <li key={s.id}>
                <div className="flex items-center gap-3 px-4 pt-3">
                  <button
                    type="button"
                    onClick={() => setPicking(s)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                      {initials(s)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{s.first_name} {s.last_name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPicking(s)}
                    className="flex min-h-11 shrink-0 items-center gap-1"
                    aria-label={`Mark ${s.first_name} ${s.last_name}`}
                  >
                    <span className={`flex size-10 items-center justify-center rounded-md text-base font-bold ${markStyle(m)}`}>
                      {m ?? "–"}
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </button>
                </div>
                {hasInfo && (
                  <button
                    type="button"
                    onClick={() => setViewingInfo(s)}
                    className="flex min-h-11 w-full flex-wrap items-center gap-1.5 px-4 pb-2 pl-[68px] text-left"
                    aria-label={`View pupil information for ${s.first_name} ${s.last_name}`}
                  >
                    {codes.map((c) => (
                      <Badge key={c.id} variant="outline" className="border-primary text-primary">
                        {c.code}
                      </Badge>
                    ))}
                    {s.medical_notes && <Badge variant="destructive">Medical</Badge>}
                    <span className="ml-1 text-xs text-muted-foreground">Tap for details</span>
                  </button>
                )}
                {!hasInfo && <div className="h-3" />}
              </li>
            );
          })}
        </ul>
      )}

      <div className="fixed inset-x-0 bottom-14 z-30 border-t border-border bg-card p-3">
        <Button className="h-12 w-full text-base" onClick={p.onSave} disabled={!p.dirty || p.saving}>
          {p.saving ? "Saving…" : "Submit register"}
        </Button>
      </div>

      <Sheet open={setAllOpen} onOpenChange={setSetAllOpen}>
        <SheetContent side="bottom" className="rounded-t-xl">
          <SheetHeader><SheetTitle>Set All</SheetTitle></SheetHeader>
          <div className="grid gap-2 p-4">
            <Button className="h-12 bg-success text-success-foreground hover:bg-success/90" onClick={() => applyAll("/")}>Present (/)</Button>
            <Button className="h-12 bg-warning text-warning-foreground hover:bg-warning/90" onClick={() => applyAll("L")}>Late (L)</Button>
            <Button className="h-12" variant="outline" onClick={() => setOtherOpen(true)}>Other</Button>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={otherOpen} onOpenChange={setOtherOpen}>
        <SheetContent side="bottom" className="rounded-t-xl">
          <SheetHeader><SheetTitle>Set All — Other</SheetTitle></SheetHeader>
          <div className="grid gap-2 p-4">
            {OTHER_CODES.map((m) => (
              <Button key={m.code} variant="outline" className="h-11 justify-start" onClick={() => applyAll(m.code)}>
                <span className="w-6 font-bold">{m.code}</span> {m.label}
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={!!picking} onOpenChange={(o) => !o && setPicking(null)}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-xl">
          <SheetHeader>
            <SheetTitle>{picking ? `${picking.first_name} ${picking.last_name}` : ""}</SheetTitle>
          </SheetHeader>
          <div className="grid gap-2 p-4">
            {MARK_CODES.map((m) => {
              const selected = !!picking && p.getMark(picking.id) === m.code;
              return (
                <Button
                  key={m.code}
                  variant="outline"
                  className={`h-11 justify-start ${selected ? `${markStyle(m.code)} border-transparent` : ""}`}
                  onClick={() => {
                    if (picking) p.setMark(picking.id, m.code);
                  }}
                >
                  <span className="w-6 font-bold">{m.code}</span> {m.label}
                </Button>
              );
            })}
            <Button
              variant="ghost"
              onClick={() => {
                if (picking) p.setMark(picking.id, undefined);
                setPicking(null);
              }}
            >
              Clear mark
            </Button>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <Button variant="outline" disabled={pickingIndex <= 0} onClick={() => movePupil(-1)}>
                <ChevronLeft className="size-4" /> Previous
              </Button>
              <Button disabled={pickingIndex < 0 || pickingIndex >= p.roster.length - 1} onClick={() => movePupil(1)}>
                Next <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={!!viewingInfo} onOpenChange={(open) => !open && setViewingInfo(null)}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-xl">
          <SheetHeader>
            <SheetTitle>{viewingInfo ? `${viewingInfo.first_name} ${viewingInfo.last_name}` : "Pupil information"}</SheetTitle>
          </SheetHeader>
          {viewingInfo && (
            <div className="grid gap-5 p-4">
              {(p.codeAssignments[viewingInfo.id] ?? []).length > 0 && (
                <section>
                  <h3 className="mb-2 text-sm font-semibold">Pupil codes</h3>
                  <div className="flex flex-wrap gap-2">
                    {(p.codeAssignments[viewingInfo.id] ?? []).map((c) => (
                      <Badge key={c.id} variant="outline" className="border-primary px-3 py-1.5 text-sm text-primary">
                        {c.code} · {c.label}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}
              {viewingInfo.medical_notes && (
                <section>
                  <h3 className="mb-2 text-sm font-semibold">Medical notes</h3>
                  <p className="rounded-md bg-destructive/10 p-3 text-sm whitespace-pre-wrap text-destructive">
                    {viewingInfo.medical_notes}
                  </p>
                </section>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
