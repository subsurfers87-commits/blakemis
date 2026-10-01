import { useState } from "react";
import { toast } from "sonner";
import { Wand2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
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
} from "@/components/ui/dialog";
import { PERIODS, type SchoolClass } from "@/lib/mis";
import {
  DAYS,
  TEACHING_PERIODS,
  buildTimetable,
  type PlannedSlot,
  type TimetableSlot,
  type Unplaced,
} from "@/lib/timetableBuild";

export function TimetableAutoBuild({
  classes,
  existing,
  onDone,
}: {
  classes: SchoolClass[];
  existing: TimetableSlot[];
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState("3");
  const [perClass, setPerClass] = useState<Record<string, string>>({});
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [periods, setPeriods] = useState<number[]>(TEACHING_PERIODS);
  const [result, setResult] = useState<{ placed: PlannedSlot[]; unplaced: Unplaced[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const isIn = (id: string) => included[id] ?? true;
  const code = (id: string) => classes.find((c) => c.id === id)?.class_code ?? "—";

  function build() {
    const lessonsPerClass: Record<string, number> = {};
    for (const c of classes) {
      if (!isIn(c.id)) continue;
      lessonsPerClass[c.id] = Number(perClass[c.id] || all) || 0;
    }
    setResult(
      buildTimetable({
        classes: classes.map((c) => ({ id: c.id, class_code: c.class_code, room: c.room_num })),
        lessonsPerClass,
        periods,
        existing,
        shuffle: true,
      }),
    );
  }

  async function save() {
    if (!result?.placed.length) return;
    setBusy(true);
    const { error } = await supabase
      .from("timetable_slots")
      .insert(result.placed.map((r) => ({ ...r, week_type: "A" })));
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Added ${result.placed.length} lessons`);
    setOpen(false);
    setResult(null);
    onDone();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={!classes.length}>
        <Wand2 className="size-4" /> Auto-build
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Auto-build timetable</DialogTitle>
            <DialogDescription>
              Choose lessons per week; lessons are spread across days and no room is double-booked.
              New lessons are added around what's already on the timetable.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <div className="flex items-end gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Lessons per week (all classes)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={35}
                    className="w-24"
                    value={all}
                    onChange={(e) => setAll(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs">Periods available for teaching</Label>
                <div className="mt-1 flex flex-wrap gap-3">
                  {PERIODS.map((p) => (
                    <label key={p.num} className="flex items-center gap-1 text-sm">
                      <Checkbox
                        checked={periods.includes(p.num)}
                        onCheckedChange={(v) =>
                          setPeriods((ps) =>
                            v ? [...ps, p.num].sort((a, b) => a - b) : ps.filter((x) => x !== p.num),
                          )
                        }
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="max-h-64 overflow-y-auto rounded-md border border-border">
              <table className="mis-grid">
                <thead>
                  <tr>
                    <th></th>
                    <th>Class</th>
                    <th>Room</th>
                    <th>Lessons</th>
                  </tr>
                </thead>
                <tbody>
                  {classes.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Checkbox
                          checked={isIn(c.id)}
                          onCheckedChange={(v) => setIncluded((s) => ({ ...s, [c.id]: !!v }))}
                        />
                      </td>
                      <td className="font-medium">
                        {c.class_code} <span className="text-muted-foreground">{c.subject}</span>
                      </td>
                      <td>{c.room_num ?? "—"}</td>
                      <td>
                        <Input
                          type="number"
                          min={0}
                          className="h-7 w-16"
                          placeholder={all}
                          value={perClass[c.id] ?? ""}
                          onChange={(e) => setPerClass((s) => ({ ...s, [c.id]: e.target.value }))}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {result && (
            <div className="space-y-3">
              {result.unplaced.length > 0 && (
                <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
                  <p className="mb-1 font-semibold">Some lessons could not be placed:</p>
                  <ul className="list-disc pl-5">
                    {result.unplaced.map((u) => (
                      <li key={u.classId}>
                        {u.classCode}: {u.count} lesson(s) — {u.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="overflow-x-auto">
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
                    {PERIODS.filter((p) => periods.includes(p.num)).map((p) => (
                      <tr key={p.num}>
                        <td className="font-medium">{p.label}</td>
                        {DAYS.map((_, i) => (
                          <td key={i} className="align-top text-xs">
                            {result.placed
                              .filter((s) => s.day_of_week === i + 1 && s.period_num === p.num)
                              .map((s, k) => (
                                <div key={k} className="mb-1 rounded bg-accent px-1.5 py-0.5 text-accent-foreground">
                                  {code(s.class_id)}
                                  {s.room && <span className="text-muted-foreground"> · {s.room}</span>}
                                </div>
                              ))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={build} disabled={!periods.length}>
              {result ? "Rebuild" : "Build preview"}
            </Button>
            <Button onClick={save} disabled={!result?.placed.length || busy}>
              Save {result?.placed.length ?? 0} lessons
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
