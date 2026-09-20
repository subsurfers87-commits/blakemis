import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarCheck, ClipboardList, GraduationCap, LayoutGrid, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VerdantMIS — School Management Information System" },
      {
        name: "description",
        content:
          "Take registers, log behaviour, run detentions, set homework and design seating plans from one clean school MIS.",
      },
      { property: "og:title", content: "VerdantMIS — School Management Information System" },
      {
        property: "og:description",
        content:
          "Take registers, log behaviour, run detentions, set homework and design seating plans from one clean school MIS.",
      },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: CalendarCheck, title: "Multi-period registers", desc: "Mark codes, late minutes and live present counts." },
  { icon: ClipboardList, title: "Behaviour & detentions", desc: "Points, house totals and automatic escalation." },
  { icon: LayoutGrid, title: "Seating plan builder", desc: "Drag-and-drop rooms with register mode." },
  { icon: GraduationCap, title: "Homework & markbook", desc: "Set tasks, track submissions, grade with feedback." },
  { icon: Users, title: "Students & staff", desc: "CSV import, roles, and printable paper registers." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground font-bold">
              V
            </div>
            <span className="text-lg font-semibold tracking-tight">VerdantMIS</span>
          </div>
          <Button asChild>
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">
          School management information system
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          Every register, mark and seat — in one calm workspace.
        </h1>
        <p className="mt-4 max-w-2xl text-base text-muted-foreground">
          VerdantMIS starts completely empty. Add your staff, import your students, build your
          timetable, and the registers, behaviour logs, detentions and seating plans fill in as you
          work.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/auth">Create the first admin account</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/auth">I already have an account</Link>
          </Button>
        </div>

        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-lg border border-border bg-card p-5 shadow-card">
              <f.icon className="size-5 text-primary" />
              <h2 className="mt-3 text-sm font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
