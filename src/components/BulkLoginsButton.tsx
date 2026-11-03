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
import { generatePupilLoginsBatch } from "@/lib/pupilAccounts.functions";
import type { Student } from "@/lib/mis";

type Result = { studentId: string; name: string; username: string; password: string; error?: string };

const BATCH = 10;

function csvCell(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function BulkLoginsButton({ students, onDone }: { students: Student[]; onDone: () => void }) {
  const generate = useServerFn(generatePupilLoginsBatch);
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [results, setResults] = useState<Result[]>([]);

  const without = students.filter((s) => !s.user_id);
  const byId = new Map(students.map((s) => [s.id, s]));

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
    a.download = `blakemis-pupil-logins-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const run = async () => {
    setRunning(true);
    setDone(0);
    const all: Result[] = [];
    const ids = without.map((s) => s.id);
    try {
      for (let i = 0; i < ids.length; i += BATCH) {
        const r = await generate({ data: { studentIds: ids.slice(i, i + BATCH) } });
        all.push(...r);
        setResults([...all]);
        setDone(Math.min(i + BATCH, ids.length));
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
      toast.success(`${ok} logins created and downloaded`);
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
        <KeyRound className="size-4" /> Bulk logins
      </Button>
      <Dialog open={open} onOpenChange={(o) => !running && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate pupil logins</DialogTitle>
            <DialogDescription>
              Creates a login for every pupil who doesn't have one yet, e.g. username <b>elijahd</b> and password{" "}
              <b>octopus27</b>. A spreadsheet of usernames and passwords downloads when it finishes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-sm">
            <p>
              <b>{without.length}</b> of {students.length} pupils need a login.
            </p>
            {(running || results.length > 0) && (
              <div className="space-y-1">
                <Progress value={without.length ? (done / without.length) * 100 : 100} />
                <p className="text-xs text-muted-foreground">
                  {done} of {without.length} done{running ? " — keep this window open" : ""}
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
              <Button disabled={running || without.length === 0} onClick={run}>
                {running ? "Generating…" : `Generate ${without.length} logins`}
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
