import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Download, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { generatePupilLoginsBatch, resetPupilPasswordsBatch } from "@/lib/pupilAccounts.functions";
import { useQuery } from "@tanstack/react-query";
import { classesQuery, classRosterQuery, type Student } from "@/lib/mis";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

type Result = { studentId: string; name: string; username: string; password: string; error?: string };

const BATCH = 10;

function csvCell(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function BulkLoginsButton({ students, onDone }: { students: Student[]; onDone: () => void }) {
  const generate = useServerFn(generatePupilLoginsBatch);
  const reset = useServerFn(resetPupilPasswordsBatch);
  const [scope, setScope] = useState("all");
  const [resetExisting, setResetExisting] = useState(false);
  const classes = useQuery({ ...classesQuery, enabled: open });
  const roster = useQuery(classRosterQuery(scope === "all" ? null : scope));
  const scoped = scope === "all" ? students : (roster.data ?? []);
  const scopeLabel =
    scope === "all" ? "school" : (classes.data?.find((c) => c.id === scope)?.class_code ?? "class");
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [results, setResults] = useState<Result[]>([]);

  const without = scoped.filter((s) => !s.user_id);
  const withLogin = scoped.filter((s) => s.user_id);
  const total = without.length + (resetExisting ? withLogin.length : 0);
  const byId = new Map([...students, ...scoped].map((s) => [s.id, s]));

  const download = (rows: Result[]) => {
    const ok = rows.filter((r) => !r.error);
    const lines = [
      ["Name", "Year", "Tutor group", "Username", "Password"].join(","),
      ...ok.map((r) => {
        const s = byId.get(r.studentId);
        return [r.name, s?.year_group ?? "", s?.roll_group ?? "", r.username, r.password].map(csvCell).join(",");
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `blakemis-pupil-logins-${scopeLabel.replace(/[^a-z0-9]+/gi, "-")}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const run = async () => {
    setRunning(true);
    setDone(0);
    const all: Result[] = [];
    const jobs: [string[], typeof generate][] = [];
    const ids = without.map((s) => s.id);
    for (let i = 0; i < ids.length; i += BATCH) jobs.push([ids.slice(i, i + BATCH), generate]);
    if (resetExisting) {
      const rids = withLogin.map((s) => s.id);
      for (let i = 0; i < rids.length; i += BATCH) jobs.push([rids.slice(i, i + BATCH), reset]);
    }
    let count = 0;
    try {
      for (const [batch, fn] of jobs) {
        const r = await fn({ data: { studentIds: batch } });
        all.push(...r);
        count += batch.length;
        setResults([...all]);
        setDone(count);
      }
    } catch (e) {
      toast.error(`Stopped early: ${(e as Error).message}`);
    } finally {
      setRunning(false);
      onDone();
    }
    const ok = all.filter((r) => !r.error).length;
    if (ok) {
      download(all);
      toast.success(`${ok} logins downloaded`);
    }
  };

  const ok = results.filter((r) => !r.error);
  const failed = results.filter((r) => r.error);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setResults([]);
          setDone(0);
          setOpen(true);
        }}
      >
        <KeyRound className="size-4" /> Download logins
      </Button>
      <Dialog open={open} onOpenChange={(o) => !running && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Download pupil logins</DialogTitle>
            <DialogDescription>
              Creates a login for every pupil who doesn't have one yet, e.g. username <b>elijahd</b> and password{" "}
              <b>octopus27</b>. A spreadsheet of usernames and passwords downloads when it finishes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm">
            <div className="space-y-1">
              <Label>Who for</Label>
              <Select value={scope} onValueChange={(v) => { setScope(v); setResults([]); setDone(0); }} disabled={running}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Whole school</SelectItem>
                  {(classes.data ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.class_code}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p>
              <b>{without.length}</b> of {scoped.length} pupils need a login · {withLogin.length} already have one.
            </p>
            {withLogin.length > 0 && (
              <label className="flex items-start gap-2">
                <Checkbox checked={resetExisting} disabled={running} onCheckedChange={(v) => setResetExisting(!!v)} />
                <span>
                  Include pupils who already have a login — they get a <b>new password</b> (old passwords can't be looked up).
                </span>
              </label>
            )}
            {(running || results.length > 0) && (
              <div className="space-y-1">
                <Progress value={total ? (done / total) * 100 : 100} />
                <p className="text-xs text-muted-foreground">
                  {done} of {total} done{running ? " — keep this window open" : ""}
                </p>
              </div>
            )}
            {!running && results.length > 0 && (
              <p>
                <span className="font-medium text-success">{ok.length} created</span>
                {failed.length > 0 && <span className="text-destructive"> · {failed.length} failed</span>}
              </p>
            )}
            {failed.length > 0 && (
              <ul className="max-h-32 overflow-y-auto text-xs text-destructive">
                {failed.map((f) => (
                  <li key={f.studentId}>
                    {f.name}: {f.error}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              Passwords can't be shown again after you close this window, so keep the downloaded file safe.
            </p>
          </div>

          <DialogFooter>
            {ok.length > 0 && !running && (
              <Button variant="outline" onClick={() => download(results)}>
                <Download className="size-4" /> Download again
              </Button>
            )}
            {results.length === 0 || running ? (
              <Button disabled={running || total === 0} onClick={run}>
                {running ? "Working…" : `Download ${total} logins`}
              </Button>
            ) : (
              <Button onClick={() => setOpen(false)}>Done</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
