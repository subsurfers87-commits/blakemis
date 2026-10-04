import logo from "@/assets/blakemis-logo.png";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Flame,
  GraduationCap,
  Bell,
  Home,
  LayoutGrid,
  LogOut,
  ShieldAlert,
  Timer,
  User,
  Users,
} from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const nav = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/register", label: "Register", icon: ClipboardCheck },
  { to: "/timetable", label: "Timetable", icon: CalendarDays },
  { to: "/behaviour", label: "Behaviour", icon: Flame },
  { to: "/homework", label: "Homework", icon: BookOpen },
  { to: "/detentions", label: "Detentions", icon: Timer },
  { to: "/seating", label: "Seating", icon: LayoutGrid },
  { to: "/students", label: "Students", icon: Users },
  { to: "/classes", label: "Classes", icon: GraduationCap },
  { to: "/pastoral", label: "Pastoral", icon: ShieldAlert },
  { to: "/alerts", label: "Alerts", icon: Bell },
  { to: "/admin", label: "Accounts", icon: User },
] as const;

const mobileNav = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/timetable", label: "Timetable", icon: CalendarDays },
  { to: "/register", label: "Register", icon: ClipboardCheck },
  { to: "/behaviour", label: "Behaviour", icon: Flame },
  { to: "/homework", label: "Homework", icon: BookOpen },
  { to: "/profile", label: "Profile", icon: User },
] as const;

const pupilNav = [
  { to: "/me", label: "My page", icon: Home },
  { to: "/profile", label: "Profile", icon: User },
] as const;

const parentNav = [
  { to: "/children", label: "My children", icon: Users },
  { to: "/profile", label: "Profile", icon: User },
] as const;

const PUPIL_PATHS = ["/me", "/children", "/profile", "/students/"];

export function AppShell({ children }: { children: ReactNode }) {
  const { fullName, roles, isStaff, loading } = useAuth();
  const isPupilOnly = !loading && !isStaff;
  const isParent = isPupilOnly && roles.includes("parent");
  const desktopNav = isParent ? parentNav : isPupilOnly ? pupilNav : nav;
  const bottomNav = isParent ? parentNav : isPupilOnly ? pupilNav : mobileNav;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  useEffect(() => {
    if (isPupilOnly && !PUPIL_PATHS.some((p) => pathname.startsWith(p))) {
      navigate({ to: isParent ? "/children" : "/me", replace: true });
    }
  }, [isPupilOnly, isParent, pathname, navigate]);

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 hidden w-56 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-2 px-4 py-4">
          <img src={logo} alt="BlakeMIS logo" className="size-8 rounded-md bg-sidebar object-contain" />
          <span className="text-sm font-semibold tracking-tight">BlakeMIS</span>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
          {desktopNav.map((item) => {
            const active = pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                }`}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border px-3 py-3">
          <p className="truncate text-xs font-medium">{fullName || "Staff"}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {roles.map((r) => (
              <Badge key={r} variant="secondary" className="text-[10px] capitalize">
                {r}
              </Badge>
            ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={signOut}
            className="mt-2 w-full justify-start px-1 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="no-print flex items-center justify-between border-b border-border bg-card px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <img src={logo} alt="BlakeMIS logo" className="size-7 rounded-md bg-sidebar object-contain" />
          <span className="text-sm font-semibold">BlakeMIS</span>
        </div>
        <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out">
          <LogOut className="size-4" />
        </Button>
      </header>

      <main className="pb-20 lg:pb-0 lg:pl-56">{children}</main>

      {/* Mobile bottom nav */}
      <nav style={{ gridTemplateColumns: `repeat(${bottomNav.length}, minmax(0, 1fr))` }} className="no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-border bg-card lg:hidden">
        {bottomNav.map((item) => {
          const active = pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center gap-0.5 py-2 text-[10px] ${
                active ? "text-primary font-medium" : "text-muted-foreground"
              }`}
            >
              <item.icon className="size-5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 lg:px-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actions,
  icon: Icon = Users,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  icon?: typeof Users;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card px-6 py-14 text-center">
      <div className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Icon className="size-5" />
      </div>
      <h2 className="mt-4 text-sm font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {actions && <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}
