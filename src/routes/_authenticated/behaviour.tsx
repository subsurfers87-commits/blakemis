import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Flame, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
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
import { fullName, studentsQuery } from "@/lib/mis";
import { useAuth } from "@/lib/useAuth";

export const Route = createFileRoute("/_authenticated/behaviour")({
  head: () => ({
    meta: [
      { title: "Behaviour — BlakeMIS" },
      { name: "description", content: "Log praise and incidents, and track live house point totals." },
      { property: "og:title", content: "Behaviour — BlakeMIS" },
      { property: "og:description", content: "Log praise and incidents, and track live house point totals." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BehaviourPage,
});

type EventRow = {
  id: string;
  student_id: string;
  type: string;
  points: number;
  category: string | null;
  notes: string | null;
  created_at: string;
  students: { first_name: string; last_name: string; house: string | null } | null;
};

function BehaviourPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const students = useQuery(studentsQuery);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({
    student_id: "",
    type: "Positive",
    points: "1",
    category: "",
    notes: "",
  });

  const events = useQuery({
    queryKey: ["behaviour-events"],
    queryFn: async (): Promise<EventRow[]> => {
      const { data, error } = await supabase
        .from("behaviour_events")
        .select("id,student_id,type,points,category,notes,created_at,students(first_name,last_name,house)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as EventRow[];
    },
  });

  const houseNames = Array.from(
    new Set(
      (students.data ?? [])
        .map((s) => s.house?.trim())
        .filter((h): h is string => !!h),
    ),
  ).sort((a, b) => a.localeCompare(b));

  const houseTotals = houseNames
    .map((h) => ({
      house: h,
      points: (events.data ?? [])
        .filter((e) => e.students?.house?.trim() === h)
        .reduce((sum, e) => sum + (e.type === "Positive" ? e.points : -Math.abs(e.points)), 0),
    }))
    .sort((a, b) => b.points - a.points || a.house.localeCompare(b.house));

  const addEvent = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("behaviour_events").insert({
        student_id: draft.student_id,
        type: draft.type,
        points: draft.type === "Positive" ? Number(draft.points) : -Math.abs(Number(draft.points)),
        category: draft.category || null,
        notes: draft.notes || null,
        logged_by: user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Behaviour event logged");
      setOpen(false);
      setDraft({ student_id: "", type: "Positive", points: "1", category: "", notes: "" });
      qc.invalidateQueries({ queryKey: ["behaviour-events"] });
      qc.invalidateQueries({ queryKey: ["house-points"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const logDialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={!students.data?.length}>
          <Plus className="size-4" /> Log event
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log behaviour event</DialogTitle>
          <DialogDescription>Positive points add to the house total; negatives subtract.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Student</Label>
            <Select
              value={draft.student_id}
              onValueChange={(v) => setDraft((d) => ({ ...d, student_id: v }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {(students.data ?? []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {fullName(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Type</Label>
            <Select value={draft.type} onValueChange={(v) => setDraft((d) => ({ ...d, type: v }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Positive">Positive</SelectItem>
                <SelectItem value="Negative">Negative</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Points</Label>
            <Input
              type="number"
              min={1}
              max={20}
              value={draft.points}
              onChange={(e) => setDraft((d) => ({ ...d, points: e.target.value }))}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Category</Label>
            <Input
              placeholder="e.g. Excellent effort / Disruption"
              maxLength={80}
              value={draft.category}
              onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Notes</Label>
            <Textarea
              maxLength={1000}
              value={draft.notes}
              onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => addEvent.mutate()} disabled={!draft.student_id || addEvent.isPending}>
            Save event
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <PageHeader title="Behaviour" subtitle="Conduct log and inter-house leaderboard" actions={logDialog} />

      <div className="space-y-4 p-4 lg:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {houseTotals.map((h, i) => (
            <div key={h.house} className="rounded-lg border border-border bg-card p-4 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{h.house}</p>
                <Badge variant={i === 0 ? "default" : "secondary"}>#{i + 1}</Badge>
              </div>
              <p className="mt-2 text-2xl font-semibold">{h.points}</p>
              <p className="text-xs text-muted-foreground">house points</p>
            </div>
          ))}
        </div>

        {houseTotals.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No houses yet — set a house on student records and totals will appear here.
          </p>
        )}

        {events.data?.length ? (
          <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
            <table className="mis-grid">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Student</th>
                  <th>House</th>
                  <th>Type</th>
                  <th>Points</th>
                  <th>Category</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {events.data.map((e) => (
                  <tr key={e.id}>
                    <td>{new Date(e.created_at).toLocaleString()}</td>
                    <td className="font-medium">
                      {e.students ? `${e.students.last_name}, ${e.students.first_name}` : "—"}
                    </td>
                    <td>{e.students?.house ?? "—"}</td>
                    <td>
                      <Badge variant={e.type === "Positive" ? "default" : "destructive"} className={e.type === "Positive" ? "bg-success text-success-foreground hover:bg-success/90" : ""}>{e.type}</Badge>
                    </td>
                    <td>{e.points}</td>
                    <td>{e.category ?? "—"}</td>
                    <td className="max-w-64 truncate">{e.notes ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Flame}
            title="No behaviour events logged"
            description="Log praise points and incidents here, or straight from a class register or seating plan."
            actions={
              students.data?.length ? (
                <Button onClick={() => setOpen(true)}>Log first event</Button>
              ) : (
                <Button asChild>
                  <Link to="/students">Add students first</Link>
                </Button>
              )
            }
          />
        )}
      </div>
    </>
  );
}
