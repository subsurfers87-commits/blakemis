import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { fullName, markTone, today, type Student } from "@/lib/mis";
import type { StudentCode } from "@/lib/studentCodes";
import { useIsMobile } from "@/hooks/use-mobile";

export const POSITIVES = [
  { label: "On Task", points: 1 },
  { label: "Great Contribution", points: 2 },
  { label: "Helping Others", points: 1 },
  { label: "Homework Excellence", points: 2 },
];
export const NEGATIVES = [
  { label: "Off Task", points: -1 },
  { label: "Talking / Disruption", points: -1 },
  { label: "Lack of Equipment", points: -1 },
  { label: "Warning Issued", points: 0 },
];

export function StudentActionSheet({
  student,
  classId,
  period,
  codes,
  points,
  mark,
  userId,
  onClose,
  onLogged,
}: {
  student: Student | null;
  classId: string;
  period: number;
  codes: StudentCode[];
  points: { pos: number; neg: number };
  mark?: string | undefined;
  userId: string | null;
  onClose: () => void;
  onLogged: (studentIds: string[], points: number) => void;
}) {
  const qc = useQueryClient();
  const isMobile = useIsMobile();
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(false);
  const [lateMins, setLateMins] = useState("5");
  const sid = student?.id ?? null;

  const recent = useQuery({
    queryKey: ["seat-recent", sid],
    enabled: !!sid,
    queryFn: async () => {
      const [b, a] = await Promise.all([
        supabase.from("behaviour_events").select("id,type,points,category,created_at").eq("student_id", sid!).order("created_at", { ascending: false }).limit(5),
        supabase.from("attendance_records").select("id,mark_code,date,period,created_at").eq("student_id", sid!).order("date", { ascending: false }).limit(200),
      ]);
      if (b.error) throw b.error;
      if (a.error) throw a.error;
      const att = a.data ?? [];
      const present = att.filter((r) => ["/", "\\", "L"].includes(r.mark_code)).length;
      const items = [
        ...(b.data ?? []).map((e) => ({ id: e.id, at: e.created_at, text: `${e.category ?? e.type} (${e.points > 0 ? "+" : ""}${e.points})` })),
        ...att.slice(0, 5).map((r) => ({ id: r.id, at: r.created_at, text: `Mark ${r.mark_code} · ${r.date} P${r.period}` })),
      ].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 5);
      return { pct: att.length ? Math.round((present / att.length) * 100) : null, items };
    },
  });

  const log = useMutation({
    mutationFn: async (b: { label: string; points: number }) => {
      const { error } = await supabase.from("behaviour_events").insert({
        student_id: sid!,
        class_id: classId,
        type: b.points > 0 ? "Positive" : "Negative",
        points: b.points,
        category: b.label,
        notes: [note.trim(), notify ? "Parent / pastoral to be notified" : ""].filter(Boolean).join(" — ") || null,
        logged_by: userId,
      });
      if (error) throw error;
      if (notify) {
        await supabase.from("alerts").insert({ student_id: sid!, kind: "behaviour", title: `${b.label} (${b.points > 0 ? "+" : ""}${b.points})`, message: note.trim() || null });
      }
    },
    onMutate: (b) => onLogged([sid!], b.points),
    onSuccess: (_d, b) => {
      toast.success(`${b.label} logged`);
      setNote("");
      qc.invalidateQueries({ queryKey: ["seat-behaviour", classId] });
      qc.invalidateQueries({ queryKey: ["seat-recent", sid] });
    },
    onError: (e: Error) => {
      toast.error(e.message);
      qc.invalidateQueries({ queryKey: ["seat-behaviour", classId] });
    },
  });

  const setMark = useMutation({
    mutationFn: async (code: string) => {
      const { error } = await supabase.from("attendance_records").upsert(
        { student_id: sid!, class_id: classId, date: today(), period, mark_code: code, late_minutes: code === "L" ? Number(lateMins) || 0 : 0, recorded_by: userId },
        { onConflict: "student_id,date,period" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Mark updated");
      qc.invalidateQueries({ queryKey: ["attendance"] });
      qc.invalidateQueries({ queryKey: ["seat-recent", sid] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Sheet open={!!student} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side={isMobile ? "bottom" : "right"} className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        {student && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-3">
                <Avatar student={student} size="size-12 text-base" />
                <div className="min-w-0">
                  <SheetTitle className="truncate">{fullName(student)}</SheetTitle>
                  <SheetDescription>
                    {student.roll_group ?? "No form"} · Attendance {recent.data?.pct ?? "—"}{recent.data?.pct != null ? "%" : ""} · <span className="text-success">+{points.pos}</span> / <span className="text-destructive">−{points.neg}</span>
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>
            <div className="space-y-4 px-4 pb-6">
              {(codes.length > 0 || student.medical_notes) && (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs">
                  <div className="flex flex-wrap gap-1">{codes.map((c) => <Badge key={c.id} variant="outline" title={c.label}>{c.code}</Badge>)}</div>
                  {student.medical_notes && <p className="mt-1"><strong>Medical:</strong> {student.medical_notes}</p>}
                </div>
              )}
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Positive</h3>
                <div className="grid grid-cols-2 gap-2">
                  {POSITIVES.map((b) => (
                    <Button key={b.label} variant="outline" className="h-auto justify-between border-success/40 py-2 text-left whitespace-normal" onClick={() => log.mutate(b)}>
                      {b.label} <span className="font-bold text-success">+{b.points}</span>
                    </Button>
                  ))}
                </div>
              </section>
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Negative</h3>
                <div className="grid grid-cols-2 gap-2">
                  {NEGATIVES.map((b) => (
                    <Button key={b.label} variant="outline" className="h-auto justify-between border-destructive/40 py-2 text-left whitespace-normal" onClick={() => log.mutate(b)}>
                      {b.label} <span className="font-bold text-destructive">{b.points}</span>
                    </Button>
                  ))}
                </div>
              </section>
              <div className="space-y-2">
                <Textarea placeholder="Optional note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
                <label className="flex items-center gap-2 text-sm"><Switch checked={notify} onCheckedChange={setNotify} /> Notify parent / pastoral</label>
              </div>
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">This lesson's mark</h3>
                <div className="flex flex-wrap items-end gap-2">
                  {[["/", "Present"], ["L", "Late"], ["N", "Absent"]].map(([c, l]) => (
                    <Button key={c} variant="outline" className={mark === c ? markTone(c!) : ""} onClick={() => setMark.mutate(c!)} disabled={setMark.isPending}>{l}</Button>
                  ))}
                  <div className="w-24 space-y-1">
                    <Label className="text-xs">Late mins</Label>
                    <Input type="number" min={0} value={lateMins} onChange={(e) => setLateMins(e.target.value)} className="h-9" />
                  </div>
                </div>
              </section>
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Recent activity</h3>
                {recent.data?.items.length ? (
                  <ul className="space-y-1 text-sm">
                    {recent.data.items.map((i) => (
                      <li key={i.id} className="flex justify-between gap-2"><span className="truncate">{i.text}</span><span className="shrink-0 text-xs text-muted-foreground">{new Date(i.at).toLocaleDateString()}</span></li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted-foreground">Nothing recorded yet.</p>}
              </section>
              <Button asChild variant="ghost" size="sm"><Link to="/students/$studentId" params={{ studentId: student.id }}>Open full profile</Link></Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export function Avatar({ student, size = "size-8 text-xs" }: { student: Student; size?: string }) {
  const initials = `${student.first_name[0] ?? ""}${student.last_name[0] ?? ""}`.toUpperCase();
  return student.photo_url ? (
    <img src={student.photo_url} alt="" className={`${size} shrink-0 rounded-full object-cover ring-2 ring-card`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground ring-2 ring-card`}>{initials}</span>
  );
}
