import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/alerts")({
  head: () => ({
    meta: [
      { title: "Alerts — BlakeMIS" },
      { name: "description", content: "Automatic alerts for unexplained absences and detentions." },
      { property: "og:title", content: "Alerts — BlakeMIS" },
      { property: "og:description", content: "Automatic alerts for unexplained absences and detentions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AlertsPage,
});

function AlertsPage() {
  const q = useQuery({
    queryKey: ["alerts-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("alerts")
        .select("*, students(first_name,last_name,parent_user_id)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <>
      <PageHeader title="Alerts" subtitle="Sent automatically to pupils' and parents' portals" />
      <div className="p-4 lg:p-6">
        {!q.data?.length ? (
          <EmptyState
            icon={Bell}
            title="No alerts yet"
            description="Alerts appear when a pupil is marked N (no reason) or given a detention."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-card">
            <table className="mis-grid">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Pupil</th>
                  <th>Type</th>
                  <th>Alert</th>
                  <th>Parent</th>
                  <th>Read</th>
                </tr>
              </thead>
              <tbody>
                {q.data.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap">{new Date(a.created_at).toLocaleString()}</td>
                    <td className="font-medium">
                      {a.students ? (
                        <Link to="/students/$studentId" params={{ studentId: a.student_id }} className="hover:underline">
                          {a.students.last_name}, {a.students.first_name}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <Badge variant={a.kind === "absence" ? "destructive" : "secondary"}>{a.kind}</Badge>
                    </td>
                    <td>
                      {a.title}
                      {a.message && <span className="text-muted-foreground"> — {a.message}</span>}
                    </td>
                    <td>{a.students?.parent_user_id ? "Linked" : <span className="text-muted-foreground">No parent login</span>}</td>
                    <td>{a.is_read ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
