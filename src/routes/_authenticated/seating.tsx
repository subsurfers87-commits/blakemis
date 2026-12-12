import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { ArrowUpDown, Eraser, LayoutGrid, Minus, Plus, Printer, Search, Shuffle, Trash2, Wand2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { classRosterQuery, classesQuery, markTone, PERIODS, today, type Student } from "@/lib/mis";
import { codeAssignmentsQuery } from "@/lib/studentCodes";
import { useAuth } from "@/lib/useAuth";
import {
  autoArrange, buildTemplate, key, quickFill, reconcileSeats, RULE_LABELS, seatPupil, TEMPLATES, unmetRules,
  type ArrangeMode, type Cell, type CellKind, type Seats, type SeatingRule, type TemplateName,
} from "@/lib/seatingEngine";
import { StudentActionSheet } from "@/components/seating/StudentActionSheet";

export const Route = createFileRoute("/_authenticated/seating")({
  head: () => ({
    meta: [
      { title: "Seating plans — BlakeMIS" },
      { name: "description", content: "Build seating plans for each class and run live lessons from them." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SeatingPage,
});

type Plan = { id: string; class_id: string; name: string; cols: number; rows: number; cells: Cell[]; seats: Seats; rules: SeatingRule[]; front_at_top: boolean };
type Tool = CellKind | "erase";
const TOOLS: { id: Tool; label: string }[] = [
  { id: "desk", label: "Desk" }, { id: "teacher", label: "Teacher" }, { id: "board", label: "Board" }, { id: "door", label: "Door" }, { id: "erase", label: "Erase" },
];
const ARRANGE: { id: ArrangeMode; label: string }[] = [
  { id: "az", label: "A–Z by surname" }, { id: "za", label: "Z–A by surname" }, { id: "boygirl", label: "Boy / girl" },
  { id: "mixed", label: "Mixed (behaviour points)" }, { id: "smart", label: "Smart shuffle" },
];
const initials = (s: Student) => `${s.first_name[0] ?? ""}${s.last_name[0] ?? ""}`.toUpperCase();

function SeatingPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const classes = useQuery(classesQuery);
  const codes = useQuery(codeAssignmentsQuery);
  const [classId, setClassId] = useState<string | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [plan, setPlanRaw] = useState<Plan | null>(null);
  const dirty = useRef(false);
  const setPlan = (fn: (p: Plan) => Plan) => { dirty.current = true; setPlanRaw((p) => (p ? fn(p) : p)); };
  const [mode, setMode] = useState<"edit" | "live">("edit");
  const [tool, setTool] = useState<Tool>("desk");
  const [picked, setPicked] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [highlight, setHighlight] = useState<string>("none");
  const [period, setPeriod] = useState(1);
  const [action, setAction] = useState<Student | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [newPlan, setNewPlan] = useState<{ name: string; template: TemplateName }>({ name: "Default Layout", template: "rows" });
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rule, setRule] = useState<{ type: SeatingRule["type"]; a: string; b: string }>({ type: "apart", a: "", b: "" });

  useEffect(() => { const f = classes.data?.[0]; if (!classId && f) setClassId(f.id); }, [classes.data, classId]);
  const roster = useQuery(classRosterQuery(classId));
  const pupils = roster.data ?? [];

  const plans = useQuery({
    queryKey: ["seating-plans", classId], enabled: !!classId,
    queryFn: async () => {
      const { data, error } = await supabase.from("seating_plans").select("*").eq("class_id", classId!).order("created_at");
      if (error) throw error;
      return (data ?? []) as unknown as Plan[];
    },
  });
  useEffect(() => {
    const list = plans.data; if (!list) return;
    if (!planId || !list.some((p) => p.id === planId)) setPlanId(list[0]?.id ?? null);
  }, [plans.data, planId]);
  // Load a plan only when switching, so background refreshes never wipe edits.
  useEffect(() => {
    const p = plans.data?.find((x) => x.id === planId) ?? null;
    dirty.current = false; setPlanRaw(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, !!plans.data]);
  // Drop seats for pupils who left the class.
  useEffect(() => {
    if (!plan || !roster.data) return;
    const clean = reconcileSeats(plan.seats, plan.cells, roster.data.map((s) => s.id));
    if (Object.keys(clean).length !== Object.keys(plan.seats).length) setPlan((p) => ({ ...p, seats: clean }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roster.data, plan?.id]);

  // Autosave every change.
  useEffect(() => {
    if (!plan || !dirty.current) return;
    const t = setTimeout(async () => {
      dirty.current = false;
      const { error } = await supabase.from("seating_plans").update({
        name: plan.name, cols: plan.cols, rows: plan.rows, cells: plan.cells, seats: plan.seats, rules: plan.rules, front_at_top: plan.front_at_top, updated_at: new Date().toISOString(),
      } as never).eq("id", plan.id);
      if (error) toast.error(error.message);
      else qc.setQueryData<Plan[]>(["seating-plans", classId], (l) => l?.map((x) => (x.id === plan.id ? plan : x)));
    }, 500);
    return () => clearTimeout(t);
  }, [plan, classId, qc]);

  const marks = useQuery({
    queryKey: ["attendance", "seat", classId, period], enabled: !!classId,
    queryFn: async () => {
      const { data, error } = await supabase.from("attendance_records").select("student_id,mark_code").eq("class_id", classId!).eq("date", today()).eq("period", period);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r) => [r.student_id, r.mark_code])) as Record<string, string>;
    },
  });
  const behaviour = useQuery({
    queryKey: ["seat-behaviour", classId], enabled: !!classId,
    queryFn: async () => {
      const ids = pupils.map((s) => s.id);
      if (!ids.length) return {} as Record<string, { pos: number; neg: number }>;
      const { data, error } = await supabase.from("behaviour_events").select("student_id,points").in("student_id", ids);
      if (error) throw error;
      const m: Record<string, { pos: number; neg: number }> = {};
      for (const r of data ?? []) { const e = (m[r.student_id] ??= { pos: 0, neg: 0 }); if (r.points > 0) e.pos += r.points; else e.neg += -r.points; }
      return m;
    },
  });

  const createPlan = useMutation({
    mutationFn: async () => {
      const cols = 9, rows = 7;
      const { data, error } = await supabase.from("seating_plans").insert({
        class_id: classId!, name: newPlan.name || "Untitled", cols, rows, cells: buildTemplate(newPlan.template, cols, rows), seats: {}, rules: [], created_by: user?.id ?? null,
      } as never).select("id").single();
      if (error) throw error;
      return (data as { id: string }).id;
    },
    onSuccess: async (id) => { await qc.invalidateQueries({ queryKey: ["seating-plans", classId] }); setPlanId(id); setNewOpen(false); toast.success("Seating plan created"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const deletePlan = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("seating_plans").delete().eq("id", planId!); if (error) throw error; },
    onSuccess: () => { setPlanId(null); qc.invalidateQueries({ queryKey: ["seating-plans", classId] }); toast.success("Plan deleted"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const byId = useMemo(() => new Map(pupils.map((s) => [s.id, s])), [pupils]);
  const name = (id: string) => { const s = byId.get(id); return s ? `${s.first_name} ${s.last_name}` : "Unknown"; };
  const seatedIds = new Set(Object.values(plan?.seats ?? {}));
  const unassigned = pupils.filter((s) => !seatedIds.has(s.id) && `${s.first_name} ${s.last_name}`.toLowerCase().includes(search.toLowerCase()));
  const unmet = plan ? unmetRules(plan.seats, plan.rules, plan.cells, name) : [];
  const allCodes = useMemo(() => { const m = new Map<string, string>(); for (const l of Object.values(codes.data ?? {})) for (const c of l) m.set(c.code, c.label); return [...m]; }, [codes.data]);

  const seat = (deskKey: string, sid: string) => setPlan((p) => ({ ...p, seats: seatPupil(p.seats, deskKey, sid) }));
  const unseat = (sid: string) => setPlan((p) => ({ ...p, seats: Object.fromEntries(Object.entries(p.seats).filter(([, v]) => v !== sid)) }));

  const paint = (x: number, y: number) => setPlan((p) => {
    const k = key(x, y);
    const cells = p.cells.filter((c) => !(c.x === x && c.y === y));
    const seats = { ...p.seats }; delete seats[k];
    if (tool !== "erase") cells.push({ x, y, kind: tool });
    return { ...p, cells, seats };
  });
  const resize = (dc: number, dr: number) => setPlan((p) => {
    const cols = Math.min(16, Math.max(3, p.cols + dc)), rows = Math.min(14, Math.max(3, p.rows + dr));
    const cells = p.cells.filter((c) => c.x < cols && c.y < rows);
    return { ...p, cols, rows, cells, seats: reconcileSeats(p.seats, cells, pupils.map((s) => s.id)) };
  });
  const arrange = (m: ArrangeMode) => {
    if (!plan) return;
    const res = autoArrange(pupils.map((s) => ({ ...s, score: (behaviour.data?.[s.id]?.pos ?? 0) - (behaviour.data?.[s.id]?.neg ?? 0) })), plan.cells, plan.rules, m);
    setPlan((p) => ({ ...p, seats: res.seats }));
    if (res.unmet.length) toast.warning(`Arranged, but ${res.unmet.length} rule(s) couldn't be met`); else toast.success("Pupils arranged");
  };

  const onCellClick = (x: number, y: number, cell?: Cell) => {
    const k = key(x, y); const sid = plan?.seats[k];
    if (mode === "live") { if (sid) setAction(byId.get(sid) ?? null); return; }
    if (picked) { if (cell?.kind === "desk") seat(k, picked); else toast.error("Choose a desk"); setPicked(null); return; }
    if (sid) { setPicked(sid); return; }
    paint(x, y);
  };
  const onDrop = (x: number, y: number, e: React.DragEvent) => {
    e.preventDefault();
    const sid = e.dataTransfer.getData("student"); if (!sid) return;
    if (plan?.cells.some((c) => c.x === x && c.y === y && c.kind === "desk")) seat(key(x, y), sid); else toast.error("Drop pupils onto a desk");
  };

  if (!classes.data?.length) return (<><PageHeader title="Seating plans" /><div className="p-4 lg:p-6"><EmptyState icon={LayoutGrid} title="No classes to seat yet" description="Create a class and enrol pupils first." actions={<Button asChild><Link to="/classes">Create a class</Link></Button>} /></div></>);

  const ys = plan ? Array.from({ length: plan.rows }, (_, i) => (plan.front_at_top ? i : plan.rows - 1 - i)) : [];
  const xs = plan ? Array.from({ length: plan.cols }, (_, i) => (plan.front_at_top ? i : plan.cols - 1 - i)) : [];
  const printCellHeight = plan ? Math.max(8, Math.min(20, (150 - (plan.rows - 1) * 1.5) / plan.rows)) : 20;
  const printGridStyle = plan ? ({
    gridTemplateColumns: `repeat(${plan.cols}, minmax(72px, 1fr))`,
    "--seating-cols": plan.cols,
    "--seating-print-cell-height": `${printCellHeight}mm`,
    "--seating-print-avatar-size": `${Math.max(3.5, Math.min(8, printCellHeight * 0.42))}mm`,
  } as CSSProperties) : undefined;

  return (
    <>
      <PageHeader title="Seating plans" subtitle={plan ? `${seatedIds.size}/${pupils.length} pupils seated` : "Choose or create a plan"}
        actions={<>
          <Select value={classId ?? ""} onValueChange={(v) => { setClassId(v); setPlanId(null); }}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Class" /></SelectTrigger>
            <SelectContent>{classes.data.map((c) => <SelectItem key={c.id} value={c.id}>{c.class_code}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={planId ?? ""} onValueChange={setPlanId}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Plan" /></SelectTrigger>
            <SelectContent>{(plans.data ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" onClick={() => setNewOpen(true)}><Plus className="size-4" /> New plan</Button>
        </>} />

      <div className="seating-print p-4 lg:p-6">
        {!plan ? (
          <EmptyState icon={LayoutGrid} title="No seating plan for this class" description="Create a plan from a room template such as rows, horseshoe or grouped tables." actions={<Button onClick={() => setNewOpen(true)}>Create seating plan</Button>} />
        ) : (
          <>
            <div className="print-only seating-print-header">
              <h1>{plan.name}</h1>
              <p>{classes.data.find((c) => c.id === classId)?.class_code} · {seatedIds.size}/{pupils.length} pupils seated</p>
            </div>
            <div className="seating-print-layout grid gap-4 lg:grid-cols-[1fr_280px]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3 shadow-card print:hidden">
                <div className="flex rounded-md border border-border p-0.5">
                  {(["edit", "live"] as const).map((m) => <Button key={m} size="sm" variant={mode === m ? "default" : "ghost"} onClick={() => { setMode(m); setPicked(null); }}>{m === "edit" ? "Edit layout" : "Live lesson"}</Button>)}
                </div>
                {mode === "edit" ? <>
                  {TOOLS.map((t) => <Button key={t.id} size="sm" variant={tool === t.id ? "secondary" : "outline"} onClick={() => setTool(t.id)}>{t.id === "erase" && <Eraser className="size-3.5" />}{t.label}</Button>)}
                  <span className="ml-1 text-xs text-muted-foreground">Cols</span>
                  <Button size="icon" variant="outline" className="size-7" aria-label="Remove column" onClick={() => resize(-1, 0)}><Minus className="size-3" /></Button>
                  <Button size="icon" variant="outline" className="size-7" aria-label="Add column" onClick={() => resize(1, 0)}><Plus className="size-3" /></Button>
                  <span className="text-xs text-muted-foreground">Rows</span>
                  <Button size="icon" variant="outline" className="size-7" aria-label="Remove row" onClick={() => resize(0, -1)}><Minus className="size-3" /></Button>
                  <Button size="icon" variant="outline" className="size-7" aria-label="Add row" onClick={() => resize(0, 1)}><Plus className="size-3" /></Button>
                </> : <>
                  <Select value={String(period)} onValueChange={(v) => setPeriod(Number(v))}>
                    <SelectTrigger className="h-8 w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>{PERIODS.map((p) => <SelectItem key={p.num} value={String(p.num)}>{p.label}</SelectItem>)}</SelectContent>
                  </Select>
                  <Select value={highlight} onValueChange={setHighlight}>
                    <SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No highlight</SelectItem>
                      <SelectItem value="behaviour">Behaviour points</SelectItem>
                      {allCodes.map(([c, l]) => <SelectItem key={c} value={`code:${c}`}>{c} — {l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </>}
                <div className="ml-auto flex flex-wrap gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button size="sm"><Wand2 className="size-4" /> Auto-arrange</Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">{ARRANGE.map((a) => <DropdownMenuItem key={a.id} onSelect={() => arrange(a.id)}>{a.label}</DropdownMenuItem>)}</DropdownMenuContent>
                  </DropdownMenu>
                  <Button size="sm" variant="outline" onClick={() => setRulesOpen(true)}>Rules ({plan.rules.length})</Button>
                  <Button size="sm" variant="outline" onClick={() => setPlan((p) => ({ ...p, front_at_top: !p.front_at_top }))}><ArrowUpDown className="size-4" /> Flip</Button>
                  <Button size="sm" variant="outline" onClick={() => window.print()}><Printer className="size-4" /> Print</Button>
                </div>
              </div>

              <div className="seating-room overflow-x-auto rounded-lg border border-border bg-card p-3 shadow-card">
                <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">{plan.front_at_top ? "Front of room" : "Back of room"}</p>
                <div className="seating-room-grid grid gap-1" style={printGridStyle}>
                  {ys.flatMap((y) => xs.map((x, xi) => {
                    const cell = plan.cells.find((c) => c.x === x && c.y === y);
                    // Neighbouring cells of the same kind join into one long desk, teacher desk or board.
                    const kindAt = (i: number) => (i < 0 || i >= xs.length ? undefined : plan.cells.find((c) => c.x === xs[i] && c.y === y)?.kind);
                    const joinL = !!cell && kindAt(xi - 1) === cell.kind;
                    const joinR = !!cell && kindAt(xi + 1) === cell.kind;
                    let run = 1;
                    while (cell && !joinL && kindAt(xi + run) === cell.kind) run++;
                    const joinCls = `${joinL ? "rounded-l-none border-l-0" : ""} ${joinR ? "seating-join-right rounded-r-none border-r-0 -mr-1" : ""}`;
                    const sid = plan.seats[key(x, y)];
                    const s = sid ? byId.get(sid) : undefined;
                    const mark = s ? marks.data?.[s.id] : undefined;
                    const pts = s ? behaviour.data?.[s.id] : undefined;
                    const hl = s && highlight.startsWith("code:") && (codes.data?.[s.id] ?? []).some((c) => `code:${c.code}` === highlight);
                    return (
                      <div key={`${x},${y}`} role="button" tabIndex={0}
                        onClick={() => onCellClick(x, y, cell)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onCellClick(x, y, cell); } }}
                        onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(x, y, e)}
                        draggable={!!s && mode === "edit"} onDragStart={(e) => s && e.dataTransfer.setData("student", s.id)}
                        className={`seating-cell relative flex h-20 cursor-pointer ${joinCls} flex-col items-center justify-center rounded-md border px-1 text-center ${cell?.kind === "desk" ? "overflow-hidden" : ""} text-[11px] leading-tight ${
                          !cell ? "border-dashed border-border/50" : cell.kind === "desk" ? (mark && mode === "live" ? markTone(mark) : "border-border bg-surface") : cell.kind === "teacher" ? "border-sidebar bg-sidebar text-sidebar-foreground" : cell.kind === "board" ? "bg-muted text-muted-foreground" : "border-info/40 bg-info/15 text-info"
                        } ${picked && picked === sid ? "ring-2 ring-primary" : ""} ${hl ? "ring-2 ring-destructive" : ""}`}>
                        {cell?.kind === "desk" ? (s ? <>
                          <span className="seating-pupil-avatar mb-1 flex size-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{mode === "live" && mark ? mark : initials(s)}</span>
                          <span className="w-full truncate font-semibold">{s.first_name} {s.last_name[0]}</span>
                          {highlight === "behaviour" && <span><span className="text-success">+{pts?.pos ?? 0}</span> <span className="text-destructive">−{pts?.neg ?? 0}</span></span>}
                          {(codes.data?.[s.id] ?? []).length > 0 && <span className="text-[9px] text-muted-foreground">{codes.data![s.id]!.map((c) => c.code).join(" ")}</span>}
                        </> : <span className="seating-pupil-avatar size-8 rounded-full border-2 border-dashed border-border" />)
                          : cell && !joinL ? <span className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center justify-center text-xs font-semibold uppercase tracking-wide" style={{ width: `calc(${run * 100}% + ${(run - 1)} * var(--seating-gap, 4px))` }}>{cell.kind === "teacher" ? "Teacher" : cell.kind === "board" ? "Board" : "Door"}</span> : null}
                      </div>
                    );
                  }))}
                </div>
                <p className="mt-2 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">{plan.front_at_top ? "Back of room" : "Front of room"}</p>
              </div>
              {unmet.length > 0 && (
                <div className="rounded-lg border border-warning/50 bg-warning/10 p-3 text-xs print:hidden">
                  <p className="font-semibold">Rules not met</p>
                  <ul className="mt-1 list-disc pl-4">{unmet.map((u) => <li key={u}>{u}</li>)}</ul>
                </div>
              )}
            </div>

            <aside className="space-y-3 print:hidden">
              <div className="rounded-lg border border-border bg-card p-3 shadow-card" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const sid = e.dataTransfer.getData("student"); if (sid) unseat(sid); }}>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Unassigned pupils</h2>
                  <Badge variant="secondary">{seatedIds.size}/{pupils.length} seated</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Drag a name onto a desk, or tap a name then tap a desk. Tap a seated pupil then another desk to move or swap. Drag back here to unseat.</p>
                <div className="relative mt-2"><Search className="absolute left-2 top-2.5 size-3.5 text-muted-foreground" /><Input className="h-8 pl-7 text-xs" placeholder="Search pupils" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <div className="mt-2 max-h-80 space-y-1 overflow-y-auto">
                  {unassigned.length === 0 && <p className="text-xs text-muted-foreground">{pupils.length ? "Everyone is seated." : "No pupils in this class."}</p>}
                  {unassigned.map((s) => (
                    <div key={s.id} draggable role="button" aria-pressed={picked === s.id}
                      onDragStart={(e) => { e.dataTransfer.setData("student", s.id); e.dataTransfer.setData("text/plain", s.id); }}
                      onClick={() => setPicked((p) => (p === s.id ? null : s.id))}
                      className={`flex cursor-grab select-none items-center gap-2 rounded-md border px-2 py-1.5 text-xs ${picked === s.id ? "border-primary bg-accent ring-2 ring-primary" : "border-border bg-surface"}`}>
                      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">{initials(s)}</span>
                      {s.last_name}, {s.first_name}
                    </div>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button size="sm" variant="outline" onClick={() => setPlan((p) => ({ ...p, seats: quickFill(p.seats, p.cells, pupils.filter((s) => !seatedIds.has(s.id)).map((s) => s.id)) }))}><Shuffle className="size-3.5" /> Fill empty</Button>
                  <Button size="sm" variant="outline" onClick={() => setPlan((p) => ({ ...p, seats: {} }))}>Clear seats</Button>
                </div>
              </div>
              <div className="rounded-lg border border-border bg-card p-3 shadow-card">
                <Label className="text-xs">Plan name</Label>
                <Input className="mt-1 h-8" value={plan.name} onChange={(e) => setPlan((p) => ({ ...p, name: e.target.value }))} />
                <Button size="sm" variant="ghost" className="mt-2 text-destructive" onClick={() => confirm("Delete this seating plan?") && deletePlan.mutate()}><Trash2 className="size-4" /> Delete plan</Button>
              </div>
            </aside>
            </div>
          </>
        )}
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New seating plan</DialogTitle><DialogDescription>Pick a room template; you can change desks afterwards.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label className="text-xs">Plan name</Label><Input value={newPlan.name} placeholder="Group Work" onChange={(e) => setNewPlan((n) => ({ ...n, name: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATES.map((t) => <Button key={t.id} variant={newPlan.template === t.id ? "default" : "outline"} onClick={() => setNewPlan((n) => ({ ...n, template: t.id }))}>{t.label}</Button>)}
            </div>
          </div>
          <DialogFooter><Button onClick={() => createPlan.mutate()} disabled={createPlan.isPending}>Create plan</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Seating rules</DialogTitle><DialogDescription>Auto-arrange follows these where it can.</DialogDescription></DialogHeader>
          <div className="space-y-2">
            {plan?.rules.length ? plan.rules.map((r) => (
              <div key={r.id} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-sm">
                <span className="flex-1">{RULE_LABELS[r.type]}: {r.students.map(name).join(" & ")}</span>
                <Button size="icon" variant="ghost" className="size-7" aria-label="Remove rule" onClick={() => setPlan((p) => ({ ...p, rules: p.rules.filter((x) => x.id !== r.id) }))}><Trash2 className="size-3.5" /></Button>
              </div>
            )) : <p className="text-sm text-muted-foreground">No rules yet.</p>}
          </div>
          <div className="grid gap-2 border-t border-border pt-3">
            <Select value={rule.type} onValueChange={(v) => setRule((r) => ({ ...r, type: v as SeatingRule["type"] }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(RULE_LABELS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
            </Select>
            {[["a", "Pupil"], ...(rule.type === "apart" || rule.type === "together" ? [["b", "Second pupil"]] : [])].map(([f, l]) => (
              <Select key={f} value={rule[f as "a" | "b"]} onValueChange={(v) => setRule((r) => ({ ...r, [f as string]: v }))}>
                <SelectTrigger><SelectValue placeholder={l} /></SelectTrigger>
                <SelectContent>{pupils.map((s) => <SelectItem key={s.id} value={s.id}>{s.last_name}, {s.first_name}</SelectItem>)}</SelectContent>
              </Select>
            ))}
          </div>
          <DialogFooter>
            <Button disabled={!rule.a || ((rule.type === "apart" || rule.type === "together") && (!rule.b || rule.b === rule.a))} onClick={() => {
              const id = Math.random().toString(36).slice(2);
              const r: SeatingRule = rule.type === "apart" || rule.type === "together" ? { id, type: rule.type, students: [rule.a, rule.b] } : { id, type: rule.type, students: [rule.a] };
              setPlan((p) => ({ ...p, rules: [...p.rules, r] })); setRule((x) => ({ ...x, a: "", b: "" }));
            }}>Add rule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {classId && <StudentActionSheet student={action} classId={classId} period={period} codes={action ? codes.data?.[action.id] ?? [] : []}
        points={(action && behaviour.data?.[action.id]) || { pos: 0, neg: 0 }} mark={action ? marks.data?.[action.id] : undefined} userId={user?.id ?? null}
        onClose={() => { setAction(null); qc.invalidateQueries({ queryKey: ["attendance", "seat", classId] }); }} onLogged={() => qc.invalidateQueries({ queryKey: ["seat-behaviour", classId] })} />}
    </>
  );
}
