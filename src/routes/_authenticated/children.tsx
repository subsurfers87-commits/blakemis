import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/useAuth";
import { EmptyState, PageHeader } from "@/components/AppShell";

export const Route = createFileRoute("/_authenticated/children")({
  head: () => ({
    meta: [
      { title: "My children — BlakeMIS" },
      { name: "description", content: "Parent view of attendance, behaviour, homework, detentions and alerts." },
      { property: "og:title", content: "My children — BlakeMIS" },
      { property: "og:description", content: "Parent view of attendance, behaviour, homework, detentions and alerts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ChildrenPage,
});

function ChildrenPage() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["my-children", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, first_name, last_name, year_group, roll_group")
        .eq("parent_user_id", user!.id)
        .order("first_name");
      const ids = (data ?? []).map((s) => s.id);
      const { data: alerts } = ids.length
        ? await supabase.from("alerts").select("student_id").in("student_id", ids).eq("is_read", false)
        : { data: [] as { student_id: string }[] };
      return (data ?? []).map((s) => ({ ...s, unread: (alerts ?? []).filter((a) => a.student_id === s.id).length }));
    },
  });

  return (
    <>
      <PageHeader title="My children" subtitle="Read-only view for parents" />
      <div className="p-4 lg:p-6">
        {q.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : !q.data?.length ? (
          <EmptyState
            title="No children linked yet"
            description="Ask the school to link your login to your child's record."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {q.data.map((s) => (
              <Link
                key={s.id}
                to="/students/$studentId"
                params={{ studentId: s.id }}
                className="rounded-lg border border-border bg-card p-4 shadow-card hover:border-primary"
              >
                <p className="font-semibold">
                  {s.first_name} {s.last_name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[s.year_group && `Year ${s.year_group}`, s.roll_group].filter(Boolean).join(" · ") || "—"}
                </p>
                {s.unread > 0 && <p className="mt-2 text-sm font-medium text-destructive">{s.unread} new alert(s)</p>}
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
