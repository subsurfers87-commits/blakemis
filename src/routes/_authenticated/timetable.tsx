import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { CalendarDays, Plus, Printer, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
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
import { PERIODS, classesQuery } from "@/lib/mis";
import { DAYS, roomConflicts, type TimetableSlot } from "@/lib/timetableBuild";
import { TimetableCsvImport } from "@/components/TimetableCsvImport";
import { TimetableAutoBuild } from "@/components/TimetableAutoBuild";
import { esc, printDocument } from "@/lib/printDoc";

export const Route = createFileRoute("/_authenticated/timetable")({
  head: () => ({
    meta: [
      { title: "Timetable — BlakeMIS" },
      { name: "description", content: "Build the weekly timetable by CSV import or auto-build." },
      { property: "og:title", content: "Timetable — BlakeMIS" },
      { property: "og:description", content: "Build the weekly timetable by CSV import or auto-build." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TimetablePage,
});

type Slot = TimetableSlot;

function TimetablePage() {
  const qc = useQueryClient();
  const classes = useQuery(classesQuery);
  const week = "A";
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<string>("all");
  const [draft, setDraft] = useState({ class_id: "", day_of_week: "1", period_num: "2", room: "" });

  const slots = useQuery({
    queryKey: ["timetable"],
    queryFn: async (): Promise<Slot[]> => {
      const { data, error } = await supabase.from("timetable_slots").select("*");
      if (error) throw error;
      return (data ?? []) as Slot[];
    },
  });

  const addSlot = useMutation({
    mutationFn: async () => {
      const cls = classes.data?.find((c) => c.id === draft.class_id);
      const { error } = await supabase.from("timetable_slots").insert({
        class_id: draft.class_id,
        day_of_week: Number(draft.day_of_week),
        period_num: Number(draft.period_num),
        week_type: week,
        room: draft.room || cls?.room_num || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Timetable slot added");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["timetable"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeSlot = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("timetable_slots").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["timetable"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const clearAll = useMutation({
    mutationFn: async () => {
      const ids = weekSlots.map((s) => s.id);
      if (!ids.length) return;
      const { error } = await supabase.from("timetable_slots").delete().in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Timetable cleared");
      qc.invalidateQueries({ queryKey: ["timetable"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["timetable"] });

  const findClass = (id: string) => classes.data?.find((x) => x.id === id);

  const allSlots = slots.data ?? [];
  const conflicts = roomConflicts(allSlots);
  const weekSlots = focus === "all" ? allSlots : allSlots.filter((s) => s.class_id === focus);
  const focusClasses = (classes.data ?? []).filter((c) => focus === "all" || c.id === focus);

  const addDialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={!classes.data?.length}>
          <Plus className="size-4" /> Add slot
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New timetable slot</DialogTitle>
          <DialogDescription>Pick a class, day and period.</DialogDescription>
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
          <div className="space-y-1">
            <Label className="text-xs">Day</Label>
            <Select
              value={draft.day_of_week}
              onValueChange={(v) => setDraft((d) => ({ ...d, day_of_week: v }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DAYS.map((d, i) => (
                  <SelectItem key={d} value={String(i + 1)}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Period</Label>
            <Select
              value={draft.period_num}
              onValueChange={(v) => setDraft((d) => ({ ...d, period_num: v }))}
            >
              <SelectTrigger>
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
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Room</Label>
            <Input value={draft.room} onChange={(e) => setDraft((d) => ({ ...d, room: e.target.value }))} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => addSlot.mutate()} disabled={!draft.class_id || addSlot.isPending}>
            Save slot
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <PageHeader
        title="Timetable"
        subtitle="Weekly lesson grid — import a file or auto-build in one go"
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                const title = focus === "all" ? "Whole school timetable" : `${findClass(focus)?.class_code ?? "Class"} timetable`;
                const rows = PERIODS.map((p) => {
                  const cells = DAYS.map((_, i) =>
                    weekSlots
                      .filter((s) => s.day_of_week === i + 1 && s.period_num === p.num)
                      .map((s) => {
                        const c = findClass(s.class_id);
                        return `<div><b>${esc(c?.class_code ?? "—")}</b> ${esc(c?.subject ?? "")}${s.room ? ` · ${esc(s.room)}` : ""}</div>`;
                      })
                      .join(""),
                  );
                  return `<tr><th>${esc(p.label)}</th>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
                }).join("");
                printDocument(
                  title,
                  `<h1>${esc(title)}</h1><p class="meta">BlakeMIS · printed ${new Date().toLocaleDateString("en-GB")}</p><table><thead><tr><th style="width:70px">Period</th>${DAYS.map((d) => `<th>${esc(d)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`,
                );
              }}
            >
              <Printer className="size-4" /> Print
            </Button>
            <Select
              value={focus}
              onValueChange={(v) => {
                setFocus(v);
                if (v !== "all") setDraft((d) => ({ ...d, class_id: v }));
              }}
            >
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Whole school</SelectItem>
                {(classes.data ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.class_code} — {c.subject}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {weekSlots.length > 0 && (
              <Button
                variant="ghost"
                onClick={() => {
                  if (
                    window.confirm(
                      focus === "all"
                        ? `Remove all ${weekSlots.length} lessons from the timetable?`
                        : `Remove ${weekSlots.length} lessons for this class?`,
                    )
                  )
                    clearAll.mutate();
                }}
                disabled={clearAll.isPending}
              >
                <Trash2 className="size-4" /> {focus === "all" ? "Clear timetable" : "Clear class"}
              </Button>
            )}
            <TimetableCsvImport classes={focusClasses} existing={allSlots} onDone={refresh} />
            <TimetableAutoBuild key={focus} classes={focusClasses} existing={allSlots} onDone={refresh} />
            {addDialog}
          </>
        }
      />

      <div className="p-4 lg:p-6">
        <div className="print-only mb-4">
          <h1 className="text-2xl font-semibold">{focus === "all" ? "Whole school timetable" : `${findClass(focus)?.class_code ?? "Class"} timetable`}</h1>
          {focus !== "all" && <p className="text-sm">{findClass(focus)?.subject}</p>}
        </div>
        {conflicts.size > 0 && (
          <p className="mb-3 rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
            Some rooms are double-booked — clashing lessons are shown in red.
          </p>
        )}
        {!classes.data?.length ? (
          <EmptyState
            icon={CalendarDays}
            title="No classes to timetable"
            description="Create teaching classes first, then place them into the weekly grid."
            actions={
              <Button asChild>
                <Link to="/classes">Create a class</Link>
              </Button>
            }
          />
        ) : (
          <div className="print-timetable overflow-x-auto rounded-lg border border-border bg-card shadow-card">
            <table className="mis-grid">
              <thead>
                <tr>
                  <th>Period</th>
                  {DAYS.map((d) => (
                    <th key={d}>{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERIODS.map((p) => (
                  <tr key={p.num}>
                    <td className="font-medium">{p.label}</td>
                    {DAYS.map((_, i) => {
                      const cell = weekSlots.filter(
                        (s) => s.day_of_week === i + 1 && s.period_num === p.num,
                      );
                      return (
                        <td key={i} className="align-top">
                          {cell.map((s) => (
                            <div
                              key={s.id}
                              className={`mb-1 flex items-center gap-1 rounded-md px-2 py-1 text-xs ${
                                conflicts.has(s.id)
                                  ? "bg-destructive/15 text-destructive"
                                  : "bg-accent text-accent-foreground"
                              }`}
                            >
                              <span className="font-medium">{findClass(s.class_id)?.class_code ?? "—"}</span>
                              <span className="truncate text-muted-foreground">
                                {findClass(s.class_id)?.subject}
                                {s.room ? ` · ${s.room}` : ""}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeSlot.mutate(s.id)}
                                aria-label="Remove slot"
                                className="no-print ml-auto"
                              >
                                <Trash2 className="size-3 text-destructive" />
                              </button>
                            </div>
                          ))}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
