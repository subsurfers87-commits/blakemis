import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowUp, GraduationCap, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Student } from "@/lib/mis";

/** "Year 7" -> "Year 8", "7" -> "8"; null when there is no number. */
export function nextYearLabel(label: string): string | null {
  const m = label.match(/\d+/);
  if (!m) return null;
  return label.replace(m[0], String(Number(m[0]) + 1));
}

export function YearGroupsButton({ students, onDone }: { students: Student[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [renames, setRenames] = useState<Record<string, string>>({});

  const groups = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of students) {
      const g = s.year_group?.trim() || "";
      if (!g) continue;
      map.set(g, [...(map.get(g) ?? []), s.id]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  }, [students]);

  const run = async (fn: () => Promise<void>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(msg);
      setRenames({});
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const move = async (changes: { ids: string[]; to: string }[]) => {
    for (const c of changes) {
      for (let i = 0; i < c.ids.length; i += 200) {
        const { error } = await supabase
          .from("students")
          .update({ year_group: c.to })
          .in("id", c.ids.slice(i, i + 200));
        if (error) throw error;
      }
    }
  };

  const moveAllUp = () => {
    const changes = groups
      .map(([g, ids]) => ({ ids, to: nextYearLabel(g) }))
      .filter((c): c is { ids: string[]; to: string } => !!c.to);
    if (!confirm(`Move every pupil up one year (${groups.map(([g]) => `${g} → ${nextYearLabel(g) ?? g}`).join(", ")})?`)) return;
    void run(() => move(changes), "Everyone moved up a year");
  };

  const removeGroup = (g: string, ids: string[]) => {
    const typed = prompt(`This permanently deletes all ${ids.length} pupils in ${g}, with their attendance, behaviour and homework records. Type ${g} to confirm.`);
    if (typed?.trim() !== g) return;
    void run(async () => {
      for (let i = 0; i < ids.length; i += 200) {
        const { error } = await supabase.from("students").delete().in("id", ids.slice(i, i + 200));
        if (error) throw error;
      }
    }, `${g} deleted`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <GraduationCap className="size-4" /> Year groups
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Year groups</DialogTitle>
          <DialogDescription>Move pupils to a new year group, or delete a whole year group.</DialogDescription>
        </DialogHeader>
        <Button disabled={busy || !groups.length} onClick={moveAllUp}>
          <ArrowUp className="size-4" /> Move everyone up a year
        </Button>
        <div className="space-y-2">
          {groups.map(([g, ids]) => (
            <div key={g} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border p-2 sm:flex">
              <div className="min-w-0 sm:w-32">
                <div className="truncate font-medium">{g}</div>
                <div className="text-xs text-muted-foreground">{ids.length} pupils</div>
              </div>
              <div className="col-span-2 flex flex-1 items-center gap-2">
                <Input
                  className="h-8"
                  placeholder="Change to, e.g. Year 8"
                  value={renames[g] ?? ""}
                  onChange={(e) => setRenames({ ...renames, [g]: e.target.value })}
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || !renames[g]?.trim()}
                  onClick={() => {
                    const to = renames[g]?.trim() ?? "";
                    void run(() => move([{ ids, to }]), `${g} is now ${to}`);
                  }}
                >
                  Change
                </Button>
                <Button size="sm" variant="outline" className="text-destructive" disabled={busy} onClick={() => removeGroup(g, ids)}>
                  <Trash2 className="size-4" />
                  <span className="sr-only">Delete {g}</span>
                </Button>
              </div>
            </div>
          ))}
          {!groups.length && <p className="text-sm text-muted-foreground">No pupils have a year group yet.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
