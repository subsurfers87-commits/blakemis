import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, KeyRound, RefreshCw, Sparkles, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createParentLogin,
  createPupilLogin,
  generatePupilLogin,
  removePupilLogin,
  resetPupilPassword,
  unlinkParent,
} from "@/lib/pupilAccounts.functions";

export function PupilLoginButton({
  studentId,
  linked,
  onDone,
}: {
  studentId: string;
  linked: boolean;
  onDone: () => void;
}) {
  const create = useServerFn(createPupilLogin);
  const generate = useServerFn(generatePupilLogin);
  const remove = useServerFn(removePupilLogin);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [generated, setGenerated] = useState<{ username: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  if (linked) return <ViewPupilLogin studentId={studentId} onDone={onDone} remove={remove} />;

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <KeyRound className="size-4" /> Create pupil login
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create pupil login</DialogTitle>
            <DialogDescription>Generate simple details automatically, or enter a school email and password.</DialogDescription>
          </DialogHeader>
          {generated ? (
            <div className="space-y-3 rounded-md border border-success/40 bg-success/10 p-4">
              <p className="flex items-center gap-2 text-sm font-medium text-success"><Check className="size-4" /> Login created</p>
              <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <span className="text-muted-foreground">Username</span><span className="font-mono font-semibold">{generated.username}</span>
                <span className="text-muted-foreground">Password</span><span className="font-mono font-semibold">{generated.password}</span>
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={async () => {
                  await navigator.clipboard.writeText(`BlakeMIS login\nUsername: ${generated.username}\nPassword: ${generated.password}`);
                  setCopied(true);
                }}
              >
                <Copy className="size-4" /> {copied ? "Copied" : "Copy login details"}
              </Button>
              <p className="text-xs text-muted-foreground">You can see these again any time with <b>View login</b>.</p>
            </div>
          ) : <div className="space-y-3">
            <Button
              className="w-full"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setGenerated(await generate({ data: { studentId } }));
                  toast.success("Pupil login generated");
                  onDone();
                } catch (e) {
                  toast.error((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Sparkles className="size-4" /> Generate login automatically
            </Button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or enter details<span className="h-px flex-1 bg-border" /></div>
            <div className="space-y-1">
              <Label className="text-xs">Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Password (at least 6 characters, e.g. octopus27)</Label>
              <Input value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          </div>}
          <DialogFooter>
            {!generated && <Button
              disabled={busy || !email || password.length < 6}
              onClick={async () => {
                setBusy(true);
                try {
                  await create({ data: { studentId, email, password } });
                  toast.success("Pupil login created");
                  setOpen(false);
                  onDone();
                } catch (e) {
                  toast.error((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Create login
            </Button>}
            {generated && <Button onClick={() => setOpen(false)}>Done</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ViewPupilLogin({
  studentId,
  onDone,
  remove,
}: {
  studentId: string;
  onDone: () => void;
  remove: (a: { data: { studentId: string } }) => Promise<unknown>;
}) {
  const reset = useServerFn(resetPupilPassword);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const login = useQuery({
    queryKey: ["pupil-login", studentId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pupil_logins").select("username, password").eq("student_id", studentId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return (
    <>
      <Button variant="outline" onClick={() => { setCopied(false); setOpen(true); }}>
        <KeyRound className="size-4" /> View login
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pupil login</DialogTitle>
            <DialogDescription>Only staff can see these details.</DialogDescription>
          </DialogHeader>
          {login.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : login.data ? (
            <div className="space-y-3 rounded-md border p-4">
              <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <span className="text-muted-foreground">Username</span><span className="font-mono font-semibold">{login.data.username}</span>
                <span className="text-muted-foreground">Password</span><span className="font-mono font-semibold">{login.data.password}</span>
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={async () => {
                  await navigator.clipboard.writeText(`BlakeMIS login\nUsername: ${login.data!.username}\nPassword: ${login.data!.password}`);
                  setCopied(true);
                }}
              >
                <Copy className="size-4" /> {copied ? "Copied" : "Copy login details"}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              This login was made before logins were saved, so its password isn't known. Press <b>New password</b> to
              give the pupil a new one you can see here from now on.
            </p>
          )}
          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              variant="outline"
              className="text-destructive"
              disabled={busy}
              onClick={async () => {
                if (!confirm("Remove this pupil's login? They won't be able to sign in.")) return;
                setBusy(true);
                try {
                  await remove({ data: { studentId } });
                  toast.success("Pupil login removed");
                  setOpen(false);
                  onDone();
                } catch (e) {
                  toast.error((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Remove login
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={async () => {
                if (login.data && !confirm("Give this pupil a new password? Their current one will stop working.")) return;
                setBusy(true);
                try {
                  await reset({ data: { studentId } });
                  await login.refetch();
                  setCopied(false);
                  toast.success("New password set");
                } catch (e) {
                  toast.error((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <RefreshCw className="size-4" /> New password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ParentLoginButton({
  studentId,
  linked,
  onDone,
}: {
  studentId: string;
  linked: boolean;
  onDone: () => void;
}) {
  const create = useServerFn(createParentLogin);
  const unlink = useServerFn(unlinkParent);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);

  if (linked)
    return (
      <Button
        variant="outline"
        disabled={busy}
        onClick={async () => {
          if (!confirm("Unlink this pupil's parent account?")) return;
          setBusy(true);
          try {
            await unlink({ data: { studentId } });
            toast.success("Parent unlinked");
            onDone();
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Users className="size-4" /> Unlink parent
      </Button>
    );

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Users className="size-4" /> Create parent login
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create parent login</DialogTitle>
            <DialogDescription>
              If this email already has a parent login (for a sibling), it is linked instead and the password is
              left unchanged.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Parent name</Label>
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Password (at least 6 characters, e.g. octopus27)</Label>
              <Input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={busy || !form.fullName || !form.email || form.password.length < 6}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await create({ data: form });
                  toast.success(r.reused ? "Existing parent linked" : "Parent login created");
                  setOpen(false);
                  onDone();
                } catch (e) {
                  toast.error((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Create login
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
