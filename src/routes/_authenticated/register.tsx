import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ClipboardCheck,
  Flame,
  LayoutGrid,
  Printer,
  Save,
  Search,
  Timer,
  Undo2,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  MARK_CODES,
  PERIODS,
  attendanceQuery,
  classRosterQuery,
  classesQuery,
  fullName,
  markTone,
  today,
  type Student,
} from "@/lib/mis";
import { useAuth } from "@/lib/useAuth";
import { MobileRegister } from "@/components/MobileRegister";
import { RegisterMarkCell } from "@/components/RegisterMarkCell";
import { codeAssignmentsQuery } from "@/lib/studentCodes";
import { esc, printDocument } from "@/lib/printDoc";

export const Route = createFileRoute("/_authenticated/register")({
  head: () => ({
    meta: [
      { title: "Class register — BlakeMIS" },
      { name: "description", content: "Take multi-period registers with live attendance counts." },
      { property: "og:title", content: "Class register — BlakeMIS" },
      { property: "og:description", content: "Take multi-period registers with live attendance counts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RegisterPage,
});

const CODES = MARK_CODES.map((m) => m.code) as string[];

function cycle(code: string | undefined) {
  if (!code) return CODES[0];
  const i = CODES.indexOf(code);
  if (i === CODES.length - 1) return undefined;
  return CODES[i + 1];
}

type MarkMap = Record<string, { code: string; late: number }>;

function key(studentId: string, period: number) {
  return `${studentId}:${period}`;
}

function RegisterPage() {
  const qc = useQueryClient();
  const { user, isAdmin, fullName: teacherName } = useAuth();
  const classes = useQuery(classesQuery);
  const [classId, setClassId] = useState<string | null>(null);
  const [date, setDate] = useState(today());
  const [activePeriod, setActivePeriod] = useState(1);
  const [projector, setProjector] = useState(false);
  const [projectorSearch, setProjectorSearch] = useState("");
  const [selected, setSelected] = useState<Student | null>(null);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);
  const [marks, setMarks] = useState<MarkMap>({});
  const [dirty, setDirty] = useState(false);

  const currentClass = classes.data?.find((c) => c.id === classId) ?? null;
  const roster = useQuery(classRosterQuery(classId));
  const attendance = useQuery(attendanceQuery(classId, date));

  const [yearPick, setYearPick] = useState<string | null>(null);
  const codeMap = useQuery(codeAssignmentsQuery);
  const submissions = useQuery({
    queryKey: ["register-submissions", classId, date],
    enabled: !!classId,
    queryFn: async () => {
      if (!classId) return new Set<number>();
      const { data, error } = await supabase
        .from("register_submissions")
        .select("period")
        .eq("class_id", classId)
        .eq("date", date);
      if (error) throw error;
      return new Set((data ?? []).map((r) => r.period));
    },
  });
  const locked = submissions.data ?? new Set<number>();
  const isLocked = (period: number) => locked.has(period);
  const detentionIds = useQuery({
    queryKey: ["register-detentions", classId],
    enabled: !!classId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("detentions")
        .select("student_id")
        .in("status", ["Pending", "Rescheduled"]);
      if (error) throw error;
      return new Set((data ?? []).map((r) => r.student_id));
    },
  });
  const unsubmit = useMutation({
    mutationFn: async (period: number) => {
      if (!classId) return;
      const { error } = await supabase
        .from("register_submissions")
        .delete()
        .eq("class_id", classId)
        .eq("date", date)
        .eq("period", period);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Register column unsubmitted");
      qc.invalidateQueries({ queryKey: ["register-submissions"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });


  const loaded = useMemo(() => {
    const map: MarkMap = {};
    for (const r of attendance.data ?? []) {
      map[key(r.student_id, r.period)] = { code: r.mark_code, late: r.late_minutes };
    }
    return map;
  }, [attendance.data]);

  useEffect(() => {
    setMarks(loaded);
    setDirty(false);
  }, [loaded]);

  useEffect(() => {
    setActiveStudentId(null);
    setSelected(null);
  }, [classId, date]);

  const presentCount = (roster.data ?? []).filter((s) => {
    const m = marks[key(s.id, activePeriod)];
    return m && ["/", "\\", "L"].includes(m.code);
  }).length;
  const projectorRows = (roster.data ?? []).filter((s) => `${s.first_name} ${s.last_name}`.toLowerCase().includes(projectorSearch.trim().toLowerCase()));
  const periodMark = (s: Student) => marks[key(s.id, activePeriod)]?.code;
  const attendedCount = (roster.data ?? []).filter((s) => ["/", "\\"].includes(periodMark(s) ?? "")).length;
  const lateCount = (roster.data ?? []).filter((s) => periodMark(s) === "L").length;
  const otherCount = (roster.data ?? []).filter((s) => { const code = periodMark(s); return code && !["/", "\\", "L"].includes(code); }).length;

  const setMark = (studentId: string, period: number, code: string | undefined) => {
    if (isLocked(period)) {
      toast.error("This column has been submitted. An admin must unsubmit it first.");
      return;
    }
    setMarks((prev) => {
      const next = { ...prev };
      const k = key(studentId, period);
      if (!code) delete next[k];
      else next[k] = { code, late: code === "L" ? prev[k]?.late || 5 : 0 };
      return next;
    });
    setDirty(true);
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!classId) return;
      const rows = Object.entries(marks).filter(([k]) => !isLocked(Number(k.split(":")[1]))).map(([k, v]) => {
        const [studentId = "", period = "0"] = k.split(":");
        return {
          student_id: studentId,
          class_id: classId,
          date,
          period: Number(period),
          mark_code: v.code,
          late_minutes: v.late,
          recorded_by: user?.id ?? null,
        };
      });
      const removed = Object.keys(loaded).filter((k) => !marks[k] && !isLocked(Number(k.split(":")[1])));
      for (const k of removed) {
        const [studentId = "", period = "0"] = k.split(":");
        const { error } = await supabase
          .from("attendance_records")
          .delete()
          .eq("student_id", studentId)
          .eq("date", date)
          .eq("period", Number(period));
        if (error) throw error;
      }

      if (rows.length) {
        const { error } = await supabase
          .from("attendance_records")
          .upsert(rows, { onConflict: "student_id,date,period" });
        if (error) throw error;
      }
      const periods = Array.from(new Set(rows.map((r) => r.period))).filter((p) => !locked.has(p));
      if (periods.length) {
        const { error } = await supabase.from("register_submissions").upsert(
          periods.map((period) => ({ class_id: classId, date, period, submitted_by: user?.id ?? null })),
          { onConflict: "class_id,date,period", ignoreDuplicates: true },
        );
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Register saved and submitted");
      qc.invalidateQueries({ queryKey: ["register-submissions"] });
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["attendance"] });
      qc.invalidateQueries({ queryKey: ["attendance-today"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const printBlank = () => {
    const list = roster.data ?? [];
    if (!currentClass) {
      toast.error("Choose a class first");
      return;
    }
    const title = `Register — ${currentClass.class_code} (${currentClass.subject})`;
    const rows = list
      .map((s, i) => `<tr><td style="width:24px">${i + 1}</td><td>${esc(fullName(s))}</td>${PERIODS.map(() => '<td class="box"></td>').join("")}</tr>`)
      .join("");
    const fs = list.length > 30 ? 9 : list.length > 22 ? 10 : 12;
    printDocument(
      title,
      `<style>body{font-size:${fs}px} td,th{padding:2px 4px} td.box{height:${list.length > 30 ? 14 : 18}px}</style><h1>${esc(title)}</h1><p class="meta">Date: ${esc(new Date(date).toLocaleDateString("en-GB"))} · Room: ${esc(currentClass.room_num ?? "—")} · Teacher: ${esc(teacherName || "")} · ${list.length} pupils</p>
      <table><thead><tr><th style="width:24px">#</th><th style="width:30%">Pupil</th>${PERIODS.map((p) => `<th>${esc(p.label)}</th>`).join("")}</tr></thead><tbody>${rows || '<tr><td colspan="8">No pupils enrolled</td></tr>'}</tbody></table>
      <p class="small">Codes: ${MARK_CODES.map((m) => `${esc(m.code)} = ${esc(m.label)}`).join(" · ")}</p>
      <p style="margin-top:24px">Teacher signature: ______________________ &nbsp; Date: ____________</p>`,
      false,
    );
  };

  const markAllPresent = () => {
    const next = { ...marks };
    for (const s of roster.data ?? []) next[key(s.id, activePeriod)] = { code: "/", late: 0 };
    setMarks(next);
    setDirty(true);
  };

  const logBehaviour = useMutation({
    mutationFn: async ({ student, type }: { student: Student; type: "Positive" | "Negative" }) => {
      const { error } = await supabase.from("behaviour_events").insert({
        student_id: student.id,
        class_id: classId,
        type,
        points: type === "Positive" ? 1 : -1,
        category: type === "Positive" ? "Praise point" : "Classroom incident",
        logged_by: user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(`${v.type} point logged for ${v.student.first_name}`);
      qc.invalidateQueries({ queryKey: ["house-points"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!classes.data?.length) {
    return (
      <>
        <PageHeader title="Class register" />
        <div className="p-4 lg:p-6">
          <EmptyState
            icon={ClipboardCheck}
            title="No classes to register yet"
            description="Create a teaching class and enrol students, then you can take registers here."
            actions={
              <Button asChild>
                <Link to="/classes">Create a class</Link>
              </Button>
            }
          />
        </div>
      </>
    );
  }

  if (!classId) {
    const yearOf = (c: { year_group: string | null; class_code: string }) => {
      const n = (c.year_group ?? "").match(/\d+/)?.[0] ?? (c.class_code ?? "").match(/^\D*(\d{1,2})/)?.[1];
      return n ? `Year ${Number(n)}` : "Other";
    };
    const extra = Array.from(new Set(classes.data.map(yearOf))).filter(
      (y) => !["Year 7", "Year 8", "Year 9", "Year 10", "Year 11"].includes(y),
    );
    const years = ["Year 7", "Year 8", "Year 9", "Year 10", "Year 11", ...extra];
    const inYear = classes.data.filter((c) => yearOf(c) === yearPick);
    return (
      <>
        <PageHeader
          title="Class register"
          subtitle={yearPick ? `${yearPick} — choose a class` : "Choose a year group"}
          actions={
            <>
              {yearPick && (
                <Button variant="outline" onClick={() => setYearPick(null)}>
                  <ArrowLeft className="size-4" /> Year groups
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link to="/detentions"><Timer className="size-4" /> Detention register</Link>
              </Button>
            </>
          }
        />
        <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 lg:p-6 xl:grid-cols-4">
          {(yearPick ? inYear : years).map((item) => {
            const isClass = typeof item !== "string";
            const label = isClass ? item.class_code : item;
            const sub = isClass
              ? `${item.subject}${item.room_num ? ` · ${item.room_num}` : ""}`
              : `${classes.data.filter((c) => yearOf(c) === item).length} classes`;
            return (
              <button
                key={isClass ? item.id : item}
                type="button"
                onClick={() => (isClass ? setClassId(item.id) : setYearPick(item))}
                className="group flex min-h-32 overflow-hidden rounded-md border border-border bg-card text-left shadow-card transition hover:border-primary hover:shadow-panel"
              >
                <span className="w-2 shrink-0 bg-primary" />
                <span className="flex min-w-0 flex-1 flex-col justify-between p-4">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {isClass ? "Class" : "Year group"}
                  </span>
                  <span className="truncate text-2xl font-bold text-foreground group-hover:text-primary">{label}</span>
                  <span className="flex items-center justify-between gap-2 border-t border-border pt-2 text-sm text-muted-foreground">
                    <span className="truncate">{sub}</span>
                    <span className="shrink-0 font-medium text-primary">Open →</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </>
    );
  }

  return (
    <>
    <div className="no-print flex flex-wrap items-center gap-2 px-4 pt-3 lg:px-6">
      <Button size="sm" variant="ghost" onClick={() => setClassId(null)}>
        <ArrowLeft className="size-4" /> Choose another class
      </Button>
      <Button size="sm" variant="outline" className="md:hidden" asChild>
        <Link to="/detentions"><Timer className="size-4" /> Detention register</Link>
      </Button>
    </div>
    <div className="md:hidden">
      <MobileRegister
        classes={classes.data ?? []}
        classId={classId}
        onClassChange={setClassId}
        currentClass={currentClass}
        teacherName={teacherName}
        date={date}
        period={activePeriod}
        onPeriodChange={setActivePeriod}
        roster={roster.data ?? []}
        codeAssignments={codeMap.data ?? {}}
        getMark={(sid) => marks[key(sid, activePeriod)]?.code}
        setMark={(sid, code) => setMark(sid, activePeriod, code)}
        onSave={() => save.mutate()}
        saving={save.isPending}
        dirty={dirty}
      />
    </div>
    <div className={`hidden md:block ${projector ? "text-base" : ""}`}>
      {/* Action toolbar */}
      <div className="no-print sticky top-0 z-20 border-b border-border bg-card">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 lg:px-6">
          <Button onClick={() => save.mutate()} disabled={!dirty || save.isPending}>
            <Save className="size-4" /> Save
          </Button>
          <Button variant="outline" asChild>
            <Link to="/dashboard">
              <X className="size-4" /> Close
            </Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setMarks(loaded);
              setDirty(false);
            }}
            disabled={!dirty}
          >
            <Undo2 className="size-4" /> Undo
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">Actions</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={markAllPresent}>Mark all present</DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setMarks({});
                  setDirty(true);
                }}
              >
                Clear all marks
              </DropdownMenuItem>
              <DropdownMenuItem onClick={printBlank}>Print blank register</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs">
              <Switch checked={projector} onCheckedChange={setProjector} /> Projector mode
            </label>
          </div>
        </div>

        {/* Metadata bar */}
        <div className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-3 lg:px-6">
          <Select value={classId ?? ""} onValueChange={(v) => setClassId(v)}>
            <SelectTrigger className="w-52">
              <SelectValue placeholder="Select class" />
            </SelectTrigger>
            <SelectContent>
              {classes.data.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.class_code} — {c.subject}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-40"
          />
          <Select value={String(activePeriod)} onValueChange={(v) => setActivePeriod(Number(v))}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((p) => (
                <SelectItem key={p.num} value={String(p.num)}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Badge variant="secondary">Room {currentClass?.room_num ?? "—"}</Badge>
          <Badge variant="secondary">{teacherName || "Staff"}</Badge>
          <span className="text-sm font-semibold text-primary">
            {presentCount} of {roster.data?.length ?? 0} Present
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-start gap-2 border-t border-border px-4 py-3 lg:px-6">
            <Button size="sm" variant="outline" onClick={markAllPresent} disabled={!roster.data?.length}>
              <ClipboardCheck className="size-4" /> Mark all present
            </Button>
            <Button size="sm" variant="outline" onClick={printBlank}>
              <Printer className="size-4" /> Print blank register
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/seating">
                <LayoutGrid className="size-4" /> Seating plan
              </Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/behaviour">
                <Flame className="size-4" /> Behaviour
              </Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/detentions"><Timer className="size-4" /> Detention register</Link>
            </Button>
        </div>
      </div>

      <div className={`flex flex-col gap-4 p-4 lg:p-6 ${projector ? "" : "lg:flex-row"}`}>
        <div className="min-w-0 flex-1">
          {projector && <>
            <div className="mb-4 grid grid-cols-3 gap-3 border-b border-border pb-4">
              <div><p className="text-xs text-muted-foreground">Present</p><p className="text-xl font-semibold text-success tabular-nums">{attendedCount}</p></div>
              <div><p className="text-xs text-muted-foreground">Late</p><p className="text-xl font-semibold text-warning tabular-nums">{lateCount}</p></div>
              <div><p className="text-xs text-muted-foreground">Other</p><p className="text-xl font-semibold text-destructive tabular-nums">{otherCount}</p></div>
            </div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">{currentClass?.class_code} · {PERIODS.find((p) => p.num === activePeriod)?.label} · {roster.data?.length ?? 0} pupils</h2>
              <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Search projector register" placeholder="Search pupil names…" className="pl-9" value={projectorSearch} onChange={(e) => setProjectorSearch(e.target.value)} /></div>
            </div>
            {isLocked(activePeriod) && <div className="mb-3 flex items-center gap-3 text-sm text-muted-foreground">Submitted{isAdmin && <Button size="sm" variant="outline" onClick={() => unsubmit.mutate(activePeriod)} disabled={unsubmit.isPending}>Unsubmit</Button>}</div>}
          </>}
          {projector ? <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
            <table className="mis-grid">
              <thead><tr><th className="sticky left-0 z-10 bg-muted">Student</th><th className="w-28 min-w-28 bg-accent text-accent-foreground">Mark</th><th>Year</th><th>Status</th><th>Flags</th></tr></thead>
              <tbody>{projectorRows.map((s, index) => { const code = periodMark(s); return <tr key={s.id} className={activeStudentId === s.id ? "bg-accent" : ""}>
                <td className={`sticky left-0 font-medium ${activeStudentId === s.id ? "bg-accent text-accent-foreground" : "bg-card"}`}><Link to="/students/$studentId" params={{ studentId: s.id }} className={`whitespace-nowrap hover:underline ${detentionIds.data?.has(s.id) ? "text-destructive" : "hover:text-primary"}`}>{fullName(s)}</Link></td>
                <td className="bg-accent/60"><RegisterMarkCell largeTapTarget label={`Mark for ${fullName(s)} ${PERIODS.find((p) => p.num === activePeriod)?.label}`} mark={code ?? "—"} tone={code ? markTone(code) : ""} active={activeStudentId === s.id} disabled={isLocked(activePeriod)} index={index} group="projector" onFocus={() => setActiveStudentId(s.id)} choices={[...MARK_CODES.map((m) => ({ value: m.code, label: `${m.code} — ${m.label}` })), { value: "", label: "Clear mark" }]} fromKey={(typed) => typed === "Backspace" || typed === "Delete" ? "" : CODES.includes(typed.toUpperCase()) ? typed.toUpperCase() : undefined} onChange={(value) => setMark(s.id, activePeriod, value || undefined)} /></td>
                <td className="whitespace-nowrap">{s.year_group ?? "—"}</td><td className="whitespace-nowrap">{MARK_CODES.find((m) => m.code === code)?.label ?? "Not marked"}</td>
                <td>{(codeMap.data?.[s.id] ?? []).map((c) => <Badge key={c.id} variant="outline" title={c.label} className="mr-1 border-primary text-primary">{c.code}</Badge>)}</td>
              </tr>; })}</tbody>
            </table>
            {!projectorRows.length && <p className="p-4 text-sm text-muted-foreground">No pupils match.</p>}
          </div> : roster.data?.length ? (
            <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
              <table className="mis-grid">
                <thead>
                  <tr>
                    <th className="sticky left-0 bg-muted">Student</th>
                    {PERIODS.map((p) => (
                      <th
                        key={p.num}
                        className={p.num === activePeriod ? "bg-accent text-accent-foreground" : ""}
                      >
                        {p.label}
                        {locked.has(p.num) && (
                          <div className="mt-0.5 text-[10px] font-normal text-muted-foreground">
                            🔒 Submitted
                            {isAdmin && (
                              <button
                                type="button"
                                className="ml-1 text-primary underline"
                                onClick={() => unsubmit.mutate(p.num)}
                              >
                                Unsubmit
                              </button>
                            )}
                          </div>
                        )}
                      </th>
                    ))}
                    <th>Flags</th>
                  </tr>
                </thead>
                 <tbody>
                   {roster.data.map((s, rowIndex) => (
                     <tr
                       key={s.id}
                       className={activeStudentId === s.id ? "bg-accent" : ""}
                       onClick={() => { setSelected(s); setActiveStudentId(s.id); }}
                     >
                       <td className={`sticky left-0 font-medium ${activeStudentId === s.id ? "bg-accent text-accent-foreground" : "bg-card"}`}>
                         <Link
                           to="/students/$studentId"
                           params={{ studentId: s.id }}
                           className={`hover:underline ${detentionIds.data?.has(s.id) ? "font-semibold text-destructive" : "hover:text-primary"}`}
                           title={detentionIds.data?.has(s.id) ? "Has a detention" : undefined}
                           onClick={(e) => e.stopPropagation()}
                         >
                           {fullName(s)}
                         </Link>
                       </td>
                       {PERIODS.map((p, colIndex) => {
                         const m = marks[key(s.id, p.num)];
                         return (
                           <td
                             key={p.num}
                             className={p.num === activePeriod ? "bg-accent/60" : ""}
                           >
                             <button
                               type="button"
                               data-mark-cell={`${rowIndex}-${colIndex}`}
                               disabled={isLocked(p.num)}
                               className={`mis-mark-cell ${m ? markTone(m.code) : ""} ${isLocked(p.num) ? "cursor-not-allowed opacity-70" : ""} ${
                                 projector ? "size-10 text-base" : ""
                               } ${activeStudentId === s.id && activePeriod === p.num ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""}`}
                               onFocus={() => {
                                 setActiveStudentId(s.id);
                                 setActivePeriod(p.num);
                               }}
                               onClick={(e) => {
                                 e.stopPropagation();
                                 setActiveStudentId(s.id);
                                 setActivePeriod(p.num);
                                 setMark(s.id, p.num, cycle(m?.code));
                               }}
                               onKeyDown={(e) => {
                                 const moveTo = (r: number, c: number) => {
                                   const next = document.querySelector<HTMLButtonElement>(
                                     `[data-mark-cell="${r}-${c}"]`,
                                   );
                                   if (next && !next.disabled) {
                                     e.preventDefault();
                                     next.focus();
                                     next.scrollIntoView({ block: "nearest", inline: "nearest" });
                                   }
                                 };
                                 if (e.key === "ArrowRight") return moveTo(rowIndex, colIndex + 1);
                                 if (e.key === "ArrowLeft") return moveTo(rowIndex, colIndex - 1);
                                 if (e.key === "ArrowDown") return moveTo(rowIndex + 1, colIndex);
                                 if (e.key === "ArrowUp") return moveTo(rowIndex - 1, colIndex);
                                 if (e.key === "Backspace" || e.key === "Delete") {
                                   e.preventDefault();
                                   setMark(s.id, p.num, undefined);
                                   return;
                                 }
                                 const typed = e.key.length === 1 ? e.key.toUpperCase() : "";
                                 if (typed && CODES.includes(typed)) {
                                   e.preventDefault();
                                   setMark(s.id, p.num, typed);
                                   moveTo(rowIndex + 1, colIndex);
                                 }
                               }}
                               aria-label={`Mark for ${fullName(s)} ${p.label}`}
                             >
                               {m?.code ?? ""}
                             </button>
                           </td>
                         );
                       })}
                      <td className="space-x-1">
                        {(codeMap.data?.[s.id] ?? []).map((c) => (
                          <Badge key={c.id} variant="outline" title={c.label} className="border-primary text-primary">
                            {c.code}
                          </Badge>
                        ))}
                        {s.medical_notes && <Badge variant="destructive">Medical</Badge>}
                        {!s.media_consent && <Badge variant="secondary">No media</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex flex-wrap items-center gap-3 border-t border-border px-3 py-2 text-xs text-muted-foreground">
                {MARK_CODES.map((m) => (
                  <span key={m.code} className="flex items-center gap-1.5">
                    <span className={`mis-mark-cell size-5 text-[11px] ${markTone(m.code)}`}>
                      {m.code}
                    </span>
                    {m.label}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              icon={ClipboardCheck}
              title="No students enrolled in this class"
              description="Enrol pupils into the class to take a register."
              actions={
                <Button asChild>
                  <Link to="/classes">Enrol students</Link>
                </Button>
              }
            />
          )}

          {/* Printable blank register */}
          <div className="print-only mt-6">
            <h2 className="text-lg font-bold">
              Blank register — {currentClass?.class_code} ({currentClass?.subject})
            </h2>
            <p className="text-sm">
              Date: {date} · Room: {currentClass?.room_num ?? "—"} · Teacher: {teacherName}
            </p>
            <table className="mis-grid mt-3">
              <thead>
                <tr>
                  <th>Student</th>
                  {PERIODS.map((p) => (
                    <th key={p.num}>{p.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(roster.data ?? []).map((s) => (
                  <tr key={s.id}>
                    <td>{fullName(s)}</td>
                    {PERIODS.map((p) => (
                      <td key={p.num} style={{ height: 28, minWidth: 40 }} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs">
              Legend: {MARK_CODES.map((m) => `${m.code} = ${m.label}`).join("  ·  ")}
            </p>
            <p className="mt-6 text-sm">Teacher signature: ______________________  Date: ____________</p>
          </div>
        </div>

        {/* Student detail panel */}
        {selected && !projector && (
          <aside className="no-print w-full shrink-0 rounded-lg border border-border bg-card p-4 shadow-panel lg:w-72">
            <div className="flex items-start justify-between">
              <h2 className="text-sm font-semibold">Student detail</h2>
              <Button variant="ghost" size="icon" onClick={() => setSelected(null)} aria-label="Close panel">
                <X className="size-4" />
              </Button>
            </div>
            <div className="mt-3 flex size-20 items-center justify-center rounded-md bg-muted text-xl font-semibold text-muted-foreground">
              {selected.first_name[0]}
              {selected.last_name[0]}
            </div>
            <p className="mt-3 text-sm font-semibold">
              {selected.first_name} {selected.last_name}
            </p>
            <dl className="mt-2 space-y-1 text-xs text-muted-foreground">
              <div className="flex justify-between">
                <dt>Date of birth</dt>
                <dd className="text-foreground">{selected.dob ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Admission no.</dt>
                <dd className="text-foreground">{selected.admission_num ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt>House</dt>
                <dd className="text-foreground">{selected.house ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Tutor group</dt>
                <dd className="text-foreground">{selected.roll_group ?? "—"}</dd>
              </div>
            </dl>
            {selected.medical_notes && (
              <p className="mt-3 rounded-md bg-destructive/10 p-2 text-xs text-destructive">
                {selected.medical_notes}
              </p>
            )}
            {(codeMap.data?.[selected.id] ?? []).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {(codeMap.data?.[selected.id] ?? []).map((c) => (
                  <Badge key={c.id} variant="outline" className="border-primary text-primary">
                    {c.code} · {c.label}
                  </Badge>
                ))}
              </div>
            )}
            <Button size="sm" variant="outline" className="mt-3 w-full" asChild>
              <Link to="/students/$studentId" params={{ studentId: selected.id }}>Open pupil profile</Link>
            </Button>
            <div className="mt-4 space-y-2">
              <Label className="text-xs">Quick behaviour</Label>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => logBehaviour.mutate({ student: selected, type: "Positive" })}
                >
                  + Praise
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="flex-1"
                  onClick={() => logBehaviour.mutate({ student: selected, type: "Negative" })}
                >
                  − Incident
                </Button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
    </>
  );
}
