import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { KeyRound, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth, type AppRole } from "@/lib/useAuth";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Accounts — VerdantMIS" },
      { name: "description", content: "Manage staff accounts, roles and password resets." },
      { property: "og:title", content: "Accounts — VerdantMIS" },
      { property: "og:description", content: "Manage staff accounts, roles and password resets." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const ROLES: AppRole[] = ["admin", "teacher", "student", "parent"];

function AdminPage() {
  const qc = useQueryClient();
  const { isAdmin, user } = useAuth();

  const accounts = useQuery({
    queryKey: ["accounts"],
    queryFn: async () => {
      const [{ data: profiles, error: pErr }, { data: roles, error: rErr }] = await Promise.all([
        supabase.from("profiles").select("id,full_name,email,department").order("full_name"),
        supabase.from("user_roles").select("user_id,role"),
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

  return (
    <>
      <PageHeader
        title="Accounts & access"
        subtitle="Staff, students and parents with role-based access"
      />

      <div className="space-y-4 p-4 lg:p-6">
        {!isAdmin && (
          <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground shadow-card">
            You can view accounts and send password resets. Only an Admin can change roles.
          </div>
        )}

        {accounts.data?.length ? (
          <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
            <table className="mis-grid">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Role</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.data.map((a) => (
                  <tr key={a.id}>
                    <td className="font-medium">
                      {a.full_name || "—"}
                      {a.id === user?.id && <Badge className="ml-2">You</Badge>}
                    </td>
                    <td>{a.email ?? "—"}</td>
                    <td>{a.department ?? "—"}</td>
                    <td>
                      {isAdmin ? (
                        <Select
                          value={a.roles[0] ?? "teacher"}
                          onValueChange={(v) => setRole.mutate({ userId: a.id, role: v as AppRole })}
                        >
                          <SelectTrigger className="h-8 w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ROLES.map((r) => (
                              <SelectItem key={r} value={r} className="capitalize">
                                {r}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="capitalize">{a.roles.join(", ") || "—"}</span>
                      )}
                    </td>
                    <td>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!a.email || resetPassword.isPending}
                        onClick={() => a.email && resetPassword.mutate(a.email)}
                      >
                        <KeyRound className="size-4" /> Send password reset
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Users}
            title="No accounts yet"
            description="Staff accounts appear here once they sign up. The first account created is the school Admin."
          />
        )}
      </div>
    </>
  );
}
