import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/useAuth";
import { EmptyState, PageHeader } from "@/components/AppShell";

export const Route = createFileRoute("/_authenticated/me")({
  head: () => ({
    meta: [
      { title: "My page — BlakeMIS" },
      { name: "description", content: "Your positive points, attendance and timetable." },
      { property: "og:title", content: "My page — BlakeMIS" },
      { property: "og:description", content: "Your positive points, attendance and timetable." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MePage,
});

function MePage() {
  const { user, roles } = useAuth();
  const q = useQuery({
    queryKey: ["my-student", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
  });
  if (roles.includes("parent")) return <Navigate to="/children" replace />;
  if (q.isLoading || !user) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  if (q.data) return <Navigate to="/students/$studentId" params={{ studentId: q.data.id }} replace />;
  return (
    <div>
      <PageHeader title="My page" />
      <div className="p-4 lg:p-6">
        <EmptyState
          title="Your login isn't linked to a pupil record"
          description="Ask a member of staff to set up your pupil login from your pupil page."
        />
      </div>
    </div>
  );
}
