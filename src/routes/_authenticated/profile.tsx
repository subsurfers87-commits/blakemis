import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/useAuth";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "My profile — VerdantMIS" },
      { name: "description", content: "Update your name, department and password." },
      { property: "og:title", content: "My profile — VerdantMIS" },
      { property: "og:description", content: "Update your name, department and password." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, roles, fullName } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [name, setName] = useState(fullName);
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => setName(fullName), [fullName]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("department")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setDepartment(data?.department ?? ""));
  }, [user]);

  const saveProfile = async () => {
    if (!user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: name, department: department || null })
      .eq("id", user.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Profile updated");
  };

  const changePassword = async () => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      toast.error(error.message);
      return;
    }
    setPassword("");
    toast.success("Password changed");
  };

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <>
      <PageHeader title="My profile" subtitle={user?.email ?? ""} />

      <div className="max-w-xl space-y-4 p-4 lg:p-6">
        <div className="rounded-lg border border-border bg-card p-5 shadow-card">
          <div className="flex flex-wrap gap-1">
            {roles.map((r) => (
              <Badge key={r} className="capitalize">
                {r}
              </Badge>
            ))}
          </div>
          <div className="mt-4 space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Full name</Label>
              <Input maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Department</Label>
              <Input
                maxLength={100}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Mathematics"
              />
            </div>
            <Button onClick={saveProfile} disabled={!name.trim()}>
              Save changes
            </Button>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-5 shadow-card">
          <h2 className="text-sm font-semibold">Change password</h2>
          <div className="mt-3 space-y-3">
            <Input
              type="password"
              minLength={6}
              placeholder="New password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button onClick={changePassword} disabled={password.length < 6}>
              Update password
            </Button>
          </div>
        </div>

        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </div>
    </>
  );
}
