import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { KeyRound, Users } from "lucide-react";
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
  removePupilLogin,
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
  const remove = useServerFn(removePupilLogin);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  if (linked)
    return (
      <Button
        variant="outline"
        disabled={busy}
        onClick={async () => {
          if (!confirm("Remove this pupil's login?")) return;
          setBusy(true);
          try {
            await remove({ data: { studentId } });
            toast.success("Pupil login removed");
            onDone();
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <KeyRound className="size-4" /> Remove pupil login
      </Button>
    );

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <KeyRound className="size-4" /> Create pupil login
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create pupil login</DialogTitle>
            <DialogDescription>The pupil signs in with this email and password.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Password (min 8 characters)</Label>
              <Input value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={busy || !email || password.length < 8}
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
              <Label className="text-xs">Password (min 8 characters)</Label>
              <Input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={busy || !form.fullName || !form.email || form.password.length < 8}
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
