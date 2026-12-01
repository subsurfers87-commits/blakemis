import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  DoorOpen,
  LayoutGrid,
  Plus,
  PresentationIcon,
  RotateCw,
  Save,
  Shuffle,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  classRosterQuery,
  classesQuery,
  layoutsQuery,
  markTone,
  today,
  type FurnitureItem,
  type Student,
} from "@/lib/mis";
import { useAuth } from "@/lib/useAuth";

export const Route = createFileRoute("/_authenticated/seating")({
  head: () => ({
    meta: [
      { title: "Seating plans — BlakeMIS" },
      { name: "description", content: "Design classroom layouts and take a register from the seating plan." },
      { property: "og:title", content: "Seating plans — BlakeMIS" },
      {
        property: "og:description",
        content: "Design classroom layouts and take a register from the seating plan.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SeatingPage,
});

const PALETTE: { kind: FurnitureItem["kind"]; label: string; w: number; h: number }[] = [
  { kind: "student_desk", label: "Student desk", w: 1, h: 1 },
  { kind: "paired_desk", label: "Paired desks", w: 2, h: 1 },
  { kind: "teacher_desk", label: "Teacher desk", w: 2, h: 1 },
  { kind: "whiteboard", label: "Whiteboard", w: 3, h: 1 },
  { kind: "door", label: "Door", w: 1, h: 1 },
  { kind: "window", label: "Window", w: 2, h: 1 },
];

const SEAT_KINDS: FurnitureItem["kind"][] = ["student_desk", "paired_desk"];
const REGISTER_CYCLE = ["/", "L", "N"];

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function SeatingPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const classes = useQuery(classesQuery);
  const layouts = useQuery(layoutsQuery);

  const [classId, setClassId] = useState<string | null>(null);
  const [layoutId, setLayoutId] = useState<string | null>(null);
  const [furniture, setFurniture] = useState<FurnitureItem[]>([]);
  const [grid, setGrid] = useState({ cols: 10, rows: 7, snap: true });
  const savedRoom = useRef<string>("[]");
  const [seats, setSeatsRaw] = useState<Record<string, string>>({}); // furnitureId -> studentId
  const seatsDirty = useRef(false);
  // Every change a teacher makes to who sits where is saved automatically.
  const setSeats: typeof setSeatsRaw = (u) => {
    seatsDirty.current = true;
    setSeatsRaw(u);
  };
  const [registerMode, setRegisterMode] = useState(false);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  // Tap a pupil, then tap a desk — works on touch screens where dragging doesn't.
  const [pickedStudent, setPickedStudent] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [newLayout, setNewLayout] = useState({ name: "", room_num: "", cols: "10", rows: "7" });

  const roster = useQuery(classRosterQuery(classId));
  const layout = layouts.data?.find((l) => l.id === layoutId) ?? null;

  useEffect(() => {
    const first = classes.data?.[0];
    if (!classId && first) setClassId(first.id);
  }, [classes.data, classId]);

  useEffect(() => {
    const first = layouts.data?.[0];
    if (!layoutId && first) setLayoutId(first.id);
  }, [layouts.data, layoutId]);


  useEffect(() => {
    if (!layout) return;
    setFurniture(layout.furniture_objects ?? []);
    setGrid(layout.grid_config ?? { cols: 10, rows: 7, snap: true });
    savedRoom.current = JSON.stringify(layout.furniture_objects ?? []);
    // Only reload the room when switching templates, so a background refresh never wipes unsaved edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout?.id]);

  const assignments = useQuery({
    queryKey: ["seating", layoutId, classId],
    enabled: !!layoutId && !!classId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("seating_assignments")
        .select("student_id,desk_x,desk_y")
        .eq("layout_id", layoutId!)
        .eq("class_id", classId!);
      if (error) throw error;
      return data ?? [];
    },
  });

  // Map saved seats onto desks only when the saved data or template changes,
  // so moving a desk keeps its pupil instead of wiping the plan.
  useEffect(() => {
    if (!assignments.data || !layout) return;
    const desks = (layout.furniture_objects ?? []).filter((f) => SEAT_KINDS.includes(f.kind));
    const next: Record<string, string> = {};
    for (const a of assignments.data) {
      const desk = desks.find((f) => f.x === a.desk_x && f.y === a.desk_y);
      if (desk) next[desk.id] = a.student_id;
    }
    seatsDirty.current = false;
    setSeatsRaw(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignments.data, layout?.id]);

  const seatStudent = (deskId: string, studentId: string) =>
    setSeats((s) => {
      const next = { ...s };
      const fromDesk = Object.entries(next).find(([, v]) => v === studentId)?.[0];
      const occupant = next[deskId];
      if (fromDesk) delete next[fromDesk];
      next[deskId] = studentId;
      if (fromDesk && occupant && occupant !== studentId) next[fromDesk] = occupant; // swap seats
      return next;
    });

  useEffect(() => {
    if (!layoutId || !classId) return;
    const roomJson = JSON.stringify(furniture);
    const roomChanged = roomJson !== savedRoom.current;
    if (!seatsDirty.current && !roomChanged) return;
    const t = setTimeout(async () => {
      seatsDirty.current = false;
      // Seats are matched to desks by position, so the room's desks must be saved too.
      if (roomChanged) {
        const { error: roomErr } = await supabase
          .from("classroom_layouts")
          .update({ grid_config: grid, furniture_objects: furniture })
          .eq("id", layoutId);
        if (roomErr) {
          toast.error(roomErr.message);
          return;
        }
        savedRoom.current = roomJson;
      }
      const { error: delErr } = await supabase
        .from("seating_assignments")
        .delete()
        .eq("layout_id", layoutId)
        .eq("class_id", classId);
      if (delErr) {
        toast.error(delErr.message);
        return;
      }
      const rows = Object.entries(seats).flatMap(([furnitureId, studentId]) => {
        const desk = furniture.find((f) => f.id === furnitureId);
        return desk ? [{ layout_id: layoutId, class_id: classId, student_id: studentId, desk_x: desk.x, desk_y: desk.y }] : [];
      });
      if (rows.length) {
        const { error } = await supabase.from("seating_assignments").insert(rows);
        if (error) toast.error(error.message);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [seats, layoutId, classId, furniture, grid]);

  const createLayout = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("classroom_layouts").insert({
        name: newLayout.name,
        room_num: newLayout.room_num || null,
        grid_config: { cols: Number(newLayout.cols), rows: Number(newLayout.rows), snap: true },
        furniture_objects: [],
        created_by: user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Room template created");
      setNewOpen(false);
      setNewLayout({ name: "", room_num: "", cols: "10", rows: "7" });
      qc.invalidateQueries({ queryKey: ["layouts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveLayout = useMutation({
    mutationFn: async () => {
      if (!layoutId) return;
      const { error } = await supabase
        .from("classroom_layouts")
        .update({ grid_config: grid, furniture_objects: furniture })
        .eq("id", layoutId);
      if (error) throw error;

      if (classId) {
        const { error: delErr } = await supabase
          .from("seating_assignments")
          .delete()
          .eq("layout_id", layoutId)
          .eq("class_id", classId);
        if (delErr) throw delErr;
        const rows = Object.entries(seats)
          .map(([furnitureId, studentId]) => {
            const desk = furniture.find((f) => f.id === furnitureId);
            if (!desk) return null;
            return { layout_id: layoutId, class_id: classId, student_id: studentId, desk_x: desk.x, desk_y: desk.y };
          })
          .filter(Boolean) as { layout_id: string; class_id: string; student_id: string; desk_x: number; desk_y: number }[];
        if (rows.length) {
          const { error: insErr } = await supabase.from("seating_assignments").insert(rows);
          if (insErr) throw insErr;
        }
      }
    },
    onSuccess: () => {
      toast.success("Seating plan saved");
      qc.invalidateQueries({ queryKey: ["layouts"] });
      qc.invalidateQueries({ queryKey: ["seating", layoutId, classId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveRegister = useMutation({
    mutationFn: async () => {
      const rows = Object.entries(marks).map(([studentId, code]) => ({
        student_id: studentId,
        class_id: classId,
        date: today(),
        period: 1,
        mark_code: code,
        late_minutes: code === "L" ? 5 : 0,
        recorded_by: user?.id ?? null,
      }));
      if (!rows.length) return;
      const { error } = await supabase
        .from("attendance_records")
        .upsert(rows, { onConflict: "student_id,date,period" });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Attendance saved from seating plan");
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const logBehaviour = useMutation({
    mutationFn: async ({ studentId, type }: { studentId: string; type: "Positive" | "Negative" }) => {
      const { error } = await supabase.from("behaviour_events").insert({
        student_id: studentId,
        class_id: classId,
        type,
        points: type === "Positive" ? 1 : -1,
        category: type === "Positive" ? "Praise point" : "Classroom incident",
        logged_by: user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: (_d, v) => toast.success(`${v.type} point logged`),
    onError: (e: Error) => toast.error(e.message),
  });

  const addFurniture = (kind: FurnitureItem["kind"]) => {
    const spec = PALETTE.find((p) => p.kind === kind)!;
    const occupied = new Set(furniture.map((f) => `${f.x},${f.y}`));
    let placed: { x: number; y: number } | null = null;
    for (let y = 0; y < grid.rows && !placed; y++) {
      for (let x = 0; x + spec.w <= grid.cols; x++) {
        if (!occupied.has(`${x},${y}`)) {
          placed = { x, y };
          break;
        }
      }
    }
    if (!placed) {
      toast.error("No free space — make the room bigger");
      return;
    }
    setFurniture((f) => [
      ...f,
      { id: uid(), kind, x: placed!.x, y: placed!.y, w: spec.w, h: spec.h, rotation: 0 },
    ]);
  };

  const seatDesks = furniture.filter((f) => SEAT_KINDS.includes(f.kind));
  const unassigned = (roster.data ?? []).filter((s) => !Object.values(seats).includes(s.id));

  const autoArrange = (mode: "alpha" | "alternate" | "random") => {
    const list = [...(roster.data ?? [])];
    if (mode === "alpha") list.sort((a, b) => a.last_name.localeCompare(b.last_name));
    if (mode === "random") list.sort(() => Math.random() - 0.5);
    if (mode === "alternate") {
      const boys = list.filter((s) => (s.gender ?? "").toLowerCase().startsWith("m"));
      const girls = list.filter((s) => !(s.gender ?? "").toLowerCase().startsWith("m"));
      list.length = 0;
      const max = Math.max(boys.length, girls.length);
      for (let i = 0; i < max; i++) {
        const b = boys[i];
        const g = girls[i];
        if (b) list.push(b);
        if (g) list.push(g);
      }
    }
    const desks = [...seatDesks].sort((a, b) => a.y - b.y || a.x - b.x);
    const next: Record<string, string> = {};
    desks.forEach((d, i) => {
      const s = list[i];
      if (s) next[d.id] = s.id;
    });

    setSeats(next);
    toast.success("Students arranged — remember to save");
  };

  const onCellDrop = (x: number, y: number, e: React.DragEvent) => {
    e.preventDefault();
    const furnitureId = e.dataTransfer.getData("furniture");
    if (furnitureId) {
      setFurniture((f) => f.map((item) => (item.id === furnitureId ? { ...item, x, y } : item)));
      return;
    }
    const studentId = e.dataTransfer.getData("student");
    if (studentId) {
      const desk = seatDesks.find(
        (d) => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h,
      );
      if (!desk) {
        toast.error("Drop pupils onto a desk");
        return;
      }
      seatStudent(desk.id, studentId);
    }
  };

  const studentById = (id?: string) => (roster.data ?? []).find((s) => s.id === id);

  const cycleMark = (studentId: string) => {
    setMarks((m) => {
      const cur = m[studentId];
      const i = cur ? REGISTER_CYCLE.indexOf(cur) : -1;
      const next = { ...m };
      if (i === REGISTER_CYCLE.length - 1) delete next[studentId];
      else next[studentId] = REGISTER_CYCLE[i + 1] ?? REGISTER_CYCLE[0]!;

      return next;
    });
  };

  if (!classes.data?.length) {
    return (
      <>
        <PageHeader title="Seating plans" />
        <div className="p-4 lg:p-6">
          <EmptyState
            icon={LayoutGrid}
            title="No classes to seat yet"
            description="Create a class and enrol students, then design a room layout for it."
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

  return (
    <>
      <PageHeader
        title="Seating plan builder"
        subtitle="Drag furniture and students, then take a register from the plan"
        actions={
          <>
            <Select value={classId ?? ""} onValueChange={setClassId}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent>
                {classes.data.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.class_code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={layoutId ?? ""} onValueChange={setLayoutId}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Room template" />
              </SelectTrigger>
              <SelectContent>
                {(layouts.data ?? []).map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setNewOpen(true)}>
              <Plus className="size-4" /> New template
            </Button>
            <Button onClick={() => saveLayout.mutate()} disabled={!layoutId || saveLayout.isPending}>
              <Save className="size-4" /> Save plan
            </Button>
          </>
        }
      />

      <div className="p-4 lg:p-6">
        {!layouts.data?.length ? (
          <EmptyState
            icon={LayoutGrid}
            title="No room templates yet"
            description="Create a room template (for example “Room 12 — Rows”) and start placing desks."
            actions={<Button onClick={() => setNewOpen(true)}>Create room template</Button>}
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3 shadow-card">
                {PALETTE.map((p) => (
                  <Button key={p.kind} size="sm" variant="outline" onClick={() => addFurniture(p.kind)}>
                    <Plus className="size-3.5" /> {p.label}
                  </Button>
                ))}
                <div className="ml-auto flex items-center gap-2 text-xs">
                  <Label className="text-xs">Cols</Label>
                  <Input
                    type="number"
                    min={4}
                    max={20}
                    className="h-8 w-16"
                    value={grid.cols}
                    onChange={(e) => setGrid((g) => ({ ...g, cols: Number(e.target.value) || 10 }))}
                  />
                  <Label className="text-xs">Rows</Label>
                  <Input
                    type="number"
                    min={3}
                    max={20}
                    className="h-8 w-16"
                    value={grid.rows}
                    onChange={(e) => setGrid((g) => ({ ...g, rows: Number(e.target.value) || 7 }))}
                  />
                  <label className="ml-2 flex items-center gap-2">
                    <Switch checked={registerMode} onCheckedChange={setRegisterMode} /> Register mode
                  </label>
                </div>
              </div>

              <div
                className="overflow-x-auto rounded-lg border border-border bg-card p-3 shadow-card"
                onDragOver={(e) => e.preventDefault()}
              >
                <div
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${grid.cols}, minmax(76px, 1fr))`,
                    gridTemplateRows: `repeat(${grid.rows}, 84px)`,
                  }}
                >
                  {Array.from({ length: grid.cols * grid.rows }).map((_, i) => {
                    const x = i % grid.cols;
                    const y = Math.floor(i / grid.cols);
                    return (
                      <div
                        key={i}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => onCellDrop(x, y, e)}
                        className="rounded-sm border border-dashed border-border/60"
                        style={{ gridColumn: x + 1, gridRow: y + 1 }}
                      />
                    );
                  })}

                  {furniture.map((item) => {
                    const student = studentById(seats[item.id]);
                    const isSeat = SEAT_KINDS.includes(item.kind);
                    const mark = student ? marks[student.id] : undefined;
                    return (
                      <div
                        key={item.id}
                        draggable={!registerMode}
                        onDragStart={(e) => {
                          // Dragging a seated desk moves the pupil to another desk; Alt-drag or empty desks move furniture
                          if (student && isSeat && !e.altKey) e.dataTransfer.setData("student", student.id);
                          else e.dataTransfer.setData("furniture", item.id);
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const sid = e.dataTransfer.getData("student");
                          if (sid && isSeat) seatStudent(item.id, sid);
                          else if (sid) toast.error("Drop pupils onto a desk");
                        }}
                        onClick={() => {
                          if (!registerMode && pickedStudent) {
                            if (isSeat) seatStudent(item.id, pickedStudent);
                            else toast.error("Drop pupils onto a desk");
                            setPickedStudent(null);
                            return;
                          }
                          if (registerMode && student) cycleMark(student.id);
                          else setSelectedItem(item.id);
                        }}
                        className={`flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-md border px-1 text-center text-[11px] leading-tight ${
                          selectedItem === item.id ? "ring-2 ring-ring" : ""
                        } ${
                          item.kind === "teacher_desk"
                            ? "bg-sidebar text-sidebar-foreground border-sidebar"
                            : item.kind === "whiteboard"
                              ? "bg-muted text-muted-foreground"
                              : item.kind === "door" || item.kind === "window"
                                ? "bg-info/15 text-info border-info/40"
                                : mark
                                  ? markTone(mark)
                                  : "bg-surface"
                        }`}
                        style={{
                          gridColumn: `${item.x + 1} / span ${item.w}`,
                          gridRow: `${item.y + 1} / span ${item.h}`,
                          transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined,
                        }}
                      >
                        {isSeat ? (
                          student ? (
                            <>
                              <span className="mb-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground ring-2 ring-card">
                                {mark ?? `${student.first_name[0] ?? ""}${student.last_name[0] ?? ""}`.toUpperCase()}
                              </span>
                              <span className="w-full truncate font-semibold">
                                {student.first_name} {student.last_name[0]}
                              </span>
                              {student.medical_notes && <span title="Medical">⚕</span>}
                              {!student.media_consent && <span title="No media consent">⦸</span>}
                            </>
                          ) : (
                            <>
                              <span className="mb-1 size-8 rounded-full border-2 border-dashed border-border" />
                              <span className="text-muted-foreground">Empty desk</span>
                            </>
                          )
                        ) : (
                          <span className="capitalize">{item.kind.replace("_", " ")}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => autoArrange("alpha")}>
                  Alphabetical
                </Button>
                <Button size="sm" variant="outline" onClick={() => autoArrange("alternate")}>
                  <Users className="size-4" /> Boy/girl alternating
                </Button>
                <Button size="sm" variant="outline" onClick={() => autoArrange("random")}>
                  <Shuffle className="size-4" /> Randomise
                </Button>
                {selectedItem && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setFurniture((f) =>
                          f.map((i) =>
                            i.id === selectedItem ? { ...i, rotation: (i.rotation + 90) % 360 } : i,
                          ),
                        )
                      }
                    >
                      <RotateCw className="size-4" /> Rotate
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setFurniture((f) =>
                          f.map((i) =>
                            i.id === selectedItem ? { ...i, w: i.w === 1 ? 2 : 1 } : i,
                          ),
                        )
                      }
                    >
                      Resize
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setFurniture((f) => f.filter((i) => i.id !== selectedItem));
                        setSelectedItem(null);
                      }}
                    >
                      <Trash2 className="size-4 text-destructive" /> Remove
                    </Button>
                    {seats[selectedItem] && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setSeats((s) => {
                            const next = { ...s };
                            delete next[selectedItem];
                            return next;
                          })
                        }
                      >
                        <User className="size-4" /> Unseat pupil
                      </Button>
                    )}
                  </>
                )}
                {registerMode && (
                  <Button size="sm" className="ml-auto" onClick={() => saveRegister.mutate()}>
                    <Save className="size-4" /> Save attendance
                  </Button>
                )}
              </div>
            </div>

            <aside className="space-y-3">
              <div
                className="rounded-lg border border-border bg-card p-3 shadow-card"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const sid = e.dataTransfer.getData("student");
                  if (!sid) return;
                  setSeats((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== sid)));
                }}
              >
                <h2 className="text-sm font-semibold">Unassigned students</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Drag a name onto a desk to seat them, or tap a name then tap a desk. Drag a seated pupil to another desk to swap seats, or back here to unseat. Hold Alt while dragging to move the desk itself.
                </p>
                <div className="mt-3 space-y-1">
                  {unassigned.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      {roster.data?.length ? "Everyone is seated." : "No students enrolled in this class."}
                    </p>
                  )}
                  {unassigned.map((s: Student) => (
                    <div
                      key={s.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("student", s.id);
                        e.dataTransfer.setData("text/plain", s.id);
                      }}
                      onClick={() => setPickedStudent((p) => (p === s.id ? null : s.id))}
                      role="button"
                      aria-pressed={pickedStudent === s.id}
                      className={`flex cursor-grab select-none items-center gap-2 rounded-md border px-2 py-1.5 text-xs ${
                        pickedStudent === s.id ? "border-primary bg-accent ring-2 ring-primary" : "border-border bg-surface"
                      }`}
                    >
                      <User className="size-3.5 text-muted-foreground" />
                      {s.last_name}, {s.first_name}
                      {s.medical_notes && <Badge variant="destructive" className="ml-auto">Med</Badge>}
                    </div>
                  ))}
                </div>
              </div>

              {registerMode && (
                <div className="rounded-lg border border-border bg-card p-3 text-xs shadow-card">
                  <p className="font-semibold">Register mode</p>
                  <p className="mt-1 text-muted-foreground">
                    Click a desk to cycle Present → Late → Absent. Then save attendance.
                  </p>
                </div>
              )}

              <div className="rounded-lg border border-border bg-card p-3 text-xs shadow-card">
                <p className="flex items-center gap-2 font-semibold">
                  <PresentationIcon className="size-4" /> Quick behaviour
                </p>
                <p className="mt-1 text-muted-foreground">
                  Select a seated pupil below to log praise or an incident.
                </p>
                <div className="mt-2 space-y-1">
                  {Object.values(seats).map((sid) => {
                    const s = studentById(sid);
                    if (!s) return null;
                    return (
                      <div key={sid} className="flex items-center gap-1">
                        <span className="flex-1 truncate">{s.first_name} {s.last_name[0]}</span>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 px-2"
                          onClick={() => logBehaviour.mutate({ studentId: sid, type: "Positive" })}
                        >
                          +
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 px-2"
                          onClick={() => logBehaviour.mutate({ studentId: sid, type: "Negative" })}
                        >
                          −
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground shadow-card">
                <p className="flex items-center gap-2 font-semibold text-foreground">
                  <DoorOpen className="size-4" /> Tip
                </p>
                Add doors, windows and a whiteboard so the plan matches the real room.
              </div>
            </aside>
          </div>
        )}
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New room template</DialogTitle>
            <DialogDescription>Name the layout and set the room grid size.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Template name</Label>
              <Input
                placeholder="Room 12 — Rows"
                value={newLayout.name}
                onChange={(e) => setNewLayout((l) => ({ ...l, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Room number</Label>
              <Input
                value={newLayout.room_num}
                onChange={(e) => setNewLayout((l) => ({ ...l, room_num: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Columns</Label>
              <Input
                type="number"
                min={4}
                max={20}
                value={newLayout.cols}
                onChange={(e) => setNewLayout((l) => ({ ...l, cols: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Rows</Label>
              <Input
                type="number"
                min={3}
                max={20}
                value={newLayout.rows}
                onChange={(e) => setNewLayout((l) => ({ ...l, rows: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => createLayout.mutate()} disabled={!newLayout.name || createLayout.isPending}>
              Create template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
