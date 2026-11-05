import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { KeyRound, Trash2, UserPlus, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth, type AppRole } from "@/lib/useAuth";
import { StudentCodesManager } from "@/components/StudentCodesManager";
import { createStaffAccount, deleteAccount } from "@/lib/pupilAccounts.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Accounts — BlakeMIS" },
      { name: "description", content: "Manage staff, pupil and parent accounts in BlakeMIS." },
      { property: "og:title", content: "Accounts — BlakeMIS" },
      { property: "og:description", content: "Manage staff, pupil and parent accounts in BlakeMIS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const PUPIL_DOMAIN = "@pupil.blakemis.local";

type Account = {
  id: string;
  full_name: string | null;
  email: string | null;
  department: string | null;
  roles: AppRole[];
};

function AdminPage() {
  const qc = useQueryClient();
  const { isAdmin, user } = useAuth();
  const removeFn = useServerFn(deleteAccount);
  const [createOpen, setCreateOpen] = useState(false);

  const accounts = useQuery({
    queryKey: ["accounts"],
    queryFn: async (): Promise<Account[]> => {
      const [{ data: profiles, error: pErr }, { data: roles, error: rErr }] = await Promise.all([
        supabase.from("profiles").select("id,full_name,email,department").order("full_name").range(0, 4999),
        supabase.from("user_roles").select("user_id,role").range(0, 4999),
      ]);
      if (pErr) throw pErr;
      if (rErr) throw rErr;
      return (profiles ?? []).map((p) => ({
        ...p,
        roles: (roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role as AppRole),
      }));
    },
  });

  const setRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      const { error: delErr } = await supabase.from("user_roles").delete().eq("user_id", userId);
      if (delErr) throw delErr;
      const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Role updated");
      qc.invalidateQueries({ queryKey: ["accounts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetPassword = useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth`,
      });
      if (error) throw error;
    },
    onSuccess: () => toast.success("Password reset email sent"),
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (a: Account) => {
      if (!confirm(`Delete ${a.full_name || a.email}'s account? They will no longer be able to sign in.`)) return false;
      await removeFn({ data: { userId: a.id } });
      return true;
    },
    onSuccess: (deleted) => {
      if (!deleted) return;
      toast.success("Account deleted");
      qc.invalidateQueries({ queryKey: ["accounts"] });
      qc.invalidateQueries({ queryKey: ["students"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const all = accounts.data ?? [];
  const staff = all.filter((a) => a.roles.some((r) => r === "admin" || r === "teacher") || a.roles.length === 0);
  const pupils = all.filter((a) => a.roles.includes("student"));
  const parents = all.filter((a) => a.roles.includes("parent"));

  const table = (rows: Account[], kind: "staff" | "pupil" | "parent") =>
    rows.length ? (
      <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
        <table className="mis-grid">
          <thead>
            <tr>
              <th>Name</th>
              <th>{kind === "pupil" ? "Username" : "Email"}</th>
              {kind === "staff" && <th>Department</th>}
              {kind === "staff" && <th>Role</th>}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="font-medium">
                  {a.full_name || "—"}
                  {a.id === user?.id && <Badge className="ml-2">You</Badge>}
                </td>
                <td className={kind === "pupil" ? "font-mono" : undefined}>
                  {kind === "pupil" ? (a.email ?? "").replace(PUPIL_DOMAIN, "") : (a.email ?? "—")}
                </td>
                {kind === "staff" && <td>{a.department ?? "—"}</td>}
                {kind === "staff" && (
                  <td>
                    {isAdmin && a.id !== user?.id ? (
                      <Select
                        value={a.roles[0] ?? "teacher"}
                        onValueChange={(v) => setRole.mutate({ userId: a.id, role: v as AppRole })}
                      >
                        <SelectTrigger className="h-8 w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="teacher">Teacher</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="capitalize">{a.roles.join(", ") || "—"}</span>
                    )}
                  </td>
                )}
                <td className="space-x-2 whitespace-nowrap">
                  {kind !== "pupil" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!a.email || resetPassword.isPending}
                      onClick={() => a.email && resetPassword.mutate(a.email)}
                    >
                      <KeyRound className="size-4" /> Password reset
                    </Button>
                  )}
                  {isAdmin && a.id !== user?.id && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive"
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(a)}
                    >
                      <Trash2 className="size-4" /> Delete
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <EmptyState
        icon={Users}
        title={`No ${kind} accounts yet`}
        description={
          kind === "staff"
            ? "Use Create staff account to add teachers and admins."
            : kind === "pupil"
              ? "Create pupil logins from the Students page, one at a time or in bulk."
              : "Create parent logins from a pupil's page."
        }
      />
    );

  return (
    <>
      <PageHeader
        title="Accounts & access"
        subtitle={`${staff.length} staff · ${pupils.length} pupils · ${parents.length} parents`}
        actions={
          isAdmin ? (
            <Button onClick={() => setCreateOpen(true)}>
              <UserPlus className="size-4" /> Create staff account
            </Button>
          ) : undefined
        }
      />

      <div className="space-y-4 p-4 lg:p-6">
        {!isAdmin && (
          <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground shadow-card">
            You can view accounts and send password resets. Only an Admin can create, change or delete accounts.
          </div>
        )}

        <Tabs defaultValue="staff">
          <TabsList>
            <TabsTrigger value="staff">Staff ({staff.length})</TabsTrigger>
            <TabsTrigger value="pupils">Pupils ({pupils.length})</TabsTrigger>
            <TabsTrigger value="parents">Parents ({parents.length})</TabsTrigger>
            {isAdmin && <TabsTrigger value="codes">Pupil codes</TabsTrigger>}
          </TabsList>
          {isAdmin && (
            <TabsContent value="codes" className="pt-2">
              <StudentCodesManager />
            </TabsContent>
          )}
          <TabsContent value="staff" className="pt-2">{table(staff, "staff")}</TabsContent>
          <TabsContent value="pupils" className="pt-2">{table(pupils, "pupil")}</TabsContent>
          <TabsContent value="parents" className="pt-2">{table(parents, "parent")}</TabsContent>
        </Tabs>
      </div>

      {isAdmin && (
        <CreateStaffDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onDone={() => qc.invalidateQueries({ queryKey: ["accounts"] })}
        />
      )}
    </>
  );
}

function CreateStaffDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone: () => void;
}) {
  const create = useServerFn(createStaffAccount);
  const empty = { fullName: "", email: "", password: "", department: "", role: "teacher" as "teacher" | "admin" };
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create staff account</DialogTitle>
          <DialogDescription>The new teacher or admin can sign in straight away with these details.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Full name</Label>
            <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Email</Label>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Password (at least 6 characters)</Label>
            <Input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Role</Label>
            <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as "teacher" | "admin" })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="teacher">Teacher</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Department (optional)</Label>
            <Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={busy || !form.fullName || !form.email || form.password.length < 6}
            onClick={async () => {
              setBusy(true);
              try {
                await create({ data: { ...form, department: form.department || undefined } });
                toast.success(`${form.role === "admin" ? "Admin" : "Teacher"} account created`);
                setForm(empty);
                onOpenChange(false);
                onDone();
              } catch (e) {
                toast.error((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Create account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
