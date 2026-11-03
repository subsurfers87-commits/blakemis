import logo from "@/assets/blakemis-logo.png";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in — BlakeMIS" },
      { name: "description", content: "Sign in to BlakeMIS to manage registers, behaviour and homework." },
      { property: "og:title", content: "Sign in — BlakeMIS" },
      { property: "og:description", content: "Staff, student and parent access to BlakeMIS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
    });
  }, [navigate]);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const login = email.trim();
    const signInEmail = login.includes("@") ? login : `${login.toLowerCase()}@pupil.blakemis.local`;
    const { error } = await supabase.auth.signInWithPassword({ email: signInEmail, password });
    setBusy(false);
    if (error) {
      toast.error(error.message === "Invalid login credentials" ? "Wrong username or password" : error.message);
      return;
    }
    navigate({ to: "/dashboard" });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2">
          <img src={logo} alt="BlakeMIS logo" className="size-9 object-contain" />
          <span className="text-lg font-semibold tracking-tight">BlakeMIS</span>
        </Link>

        <div className="rounded-lg border border-border bg-card p-6 shadow-panel">
          <h1 className="text-lg font-semibold">Sign in</h1>
          <form className="space-y-4 pt-4" onSubmit={signIn}>
            <div className="space-y-2">
              <Label htmlFor="email">Email or pupil username</Label>
              <Input
                id="email"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="e.g. elijahd"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <p className="mt-4 text-xs text-muted-foreground">
            Accounts are created by the school. Ask your teacher or school office if you don't have a login.
          </p>
        </div>
      </div>
    </div>
  );
}
