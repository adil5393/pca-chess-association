import clsx from "clsx";
import { LayoutDashboard, Users, UserPlus, Building2, ClipboardCheck, ShieldCheck, SlidersHorizontal, Bell, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { can, useAuth } from "@/lib/auth";
import { pad2 } from "@/lib/format";
import type { AdminStats } from "@/lib/types";
import { KingIcon } from "./icons";
import { StatusBadge } from "./ui";

const ROLE_LABEL: Record<string, string> = { admin: "Admin portal", reviewer: "Reviewer access", viewer: "View-only access" };

interface NavItem { to: string; label: string; short: string; icon: LucideIcon; end?: boolean; badge?: number }

/** Sidebar on desktop, top bar + tab strip on mobile. School = tournament green, admin = ebony. */
export function PortalLayout({ variant }: { variant: "school" | "admin" }) {
  const { me, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [pending, setPending] = useState<number>();
  const [unread, setUnread] = useState<number>();
  const isAdmin = variant === "admin";

  useEffect(() => {
    if (isAdmin) api.get<AdminStats>("/admin/stats").then((r) => setPending(r.data.schools.pending));
  }, [isAdmin, location.pathname]);

  // Unread notifications: on every page change, every minute, and cleared when the page is opened.
  useEffect(() => {
    if (!isAdmin) return;
    const check = () => api.get<{ unread: number }>("/admin/activity/unread").then((r) => setUnread(r.data.unread)).catch(() => {});
    check();
    const t = setInterval(check, 60_000);
    const seen = () => setUnread(0);
    window.addEventListener("pca:notifications-seen", seen);
    return () => { clearInterval(t); window.removeEventListener("pca:notifications-seen", seen); };
  }, [isAdmin, location.pathname]);

  const school = me?.school;
  const approved = school?.status === "approved";
  const nav: NavItem[] = isAdmin
    ? [
        { to: "/admin", label: "Overview", short: "Overview", icon: LayoutDashboard, end: true },
        { to: "/admin/notifications", label: "Notifications", short: "Alerts", icon: Bell, badge: unread },
        { to: "/admin/approvals", label: "Approvals queue", short: "Approvals", icon: ClipboardCheck, badge: pending },
        { to: "/admin/schools", label: "Schools directory", short: "Schools", icon: Building2 },
        { to: "/admin/players", label: "All players", short: "Players", icon: Users },
        { to: "/admin/settings", label: "Settings", short: "Settings", icon: SlidersHorizontal },
        ...(can(me, "manage") ? [{ to: "/admin/users", label: "Staff accounts", short: "Staff", icon: ShieldCheck }] : []),
      ]
    : [
        { to: "/school", label: "Dashboard", short: "Dashboard", icon: LayoutDashboard, end: true },
        { to: "/school/players", label: "Players list", short: "Players", icon: Users, end: true },
        ...(approved ? [{ to: "/school/players/new", label: "Add players", short: "Add", icon: UserPlus }] : []),
        { to: "/school/profile", label: "School profile", short: "Profile", icon: Building2 },
      ];

  const tone = isAdmin
    ? { bg: "bg-dark-surface text-on-dark-surface", active: "bg-on-dark-surface/10", muted: "text-on-dark-surface/80", hover: "hover:bg-on-dark-surface/10" }
    : { bg: "bg-primary text-on-primary", active: "bg-on-primary/15", muted: "text-on-primary/80", hover: "hover:bg-on-primary/10" };

  async function signOut() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Mobile top bar */}
      <header className={clsx("sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-outline px-4 py-3.5 lg:hidden", tone.bg)}>
        <div className="flex min-w-0 items-center gap-2.5">
          <KingIcon />
          <div className="min-w-0">
            <p className="truncate font-body text-label-lg">{isAdmin ? "PCA Secretariat" : school?.name}</p>
            <p className="font-mono text-label-sm uppercase opacity-75">{isAdmin ? ROLE_LABEL[me?.role ?? "admin"] : school?.code ?? "Application pending"}</p>
          </div>
        </div>
        {school ? <StatusBadge status={school.status} /> : (
          <button onClick={signOut} className="font-mono text-label-sm uppercase text-accent">Sign out</button>
        )}
      </header>
      <nav className="flex items-center gap-4 overflow-x-auto border-b border-outline-subtle bg-surface-container px-4 py-2 lg:hidden" aria-label="Portal">
        {nav.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end}
            className={({ isActive }) => clsx("shrink-0 border-b-2 pb-1 font-body text-label-lg", isActive ? "border-primary text-on-surface" : "border-transparent text-on-surface-variant")}>
            {item.short}{item.badge ? ` (${item.badge})` : ""}
          </NavLink>
        ))}
        {school && <button onClick={signOut} className="ml-auto shrink-0 pb-1 font-body text-label-lg text-on-surface-variant">Sign out</button>}
      </nav>

      {/* Desktop sidebar */}
      <aside className={clsx("hidden w-64 shrink-0 flex-col justify-between border-r border-outline lg:flex lg:min-h-screen", tone.bg)}>
        <div className="flex flex-col gap-6 p-6">
          <Link to={isAdmin ? "/admin" : "/school"} className="flex items-center gap-3 border-b border-outline/40 pb-4">
            <KingIcon />
            <div>
              <span className="block font-headline text-title-md">{isAdmin ? "PCA Secretariat" : "PCA School Portal"}</span>
              <span className="block font-mono text-label-sm uppercase opacity-70">{isAdmin ? ROLE_LABEL[me?.role ?? "admin"] : "Pratapgarh · UP"}</span>
            </div>
          </Link>

          {school && (
            <div className="flex flex-col gap-2 rounded-sm border border-outline/40 bg-dark-surface/40 p-4">
              <span className="font-mono text-label-sm uppercase text-accent">{school.code ?? "Application pending"}</span>
              <p className="font-body text-label-lg">{school.name}</p>
              <StatusBadge status={school.status} />
            </div>
          )}

          <nav className="flex flex-col gap-1" aria-label="Portal">
            {nav.map(({ to, label, icon: Icon, end, badge }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => clsx(
                  "flex items-center justify-between rounded-sm px-3 py-2.5 font-body text-label-lg",
                  isActive ? clsx(tone.active, "border-l-2 border-accent") : clsx(tone.muted, tone.hover),
                )}>
                <span className="flex items-center gap-3"><Icon size={18} strokeWidth={1.5} />{label}</span>
                {!!badge && <span className="rounded-sm bg-warning px-2 py-0.5 font-mono text-label-sm text-on-warning">{pad2(badge)}</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-outline/40 p-6">
          <span className={clsx("truncate font-body text-label-lg", tone.muted)} title={me?.email}>{me?.email}</span>
          <button onClick={signOut} className="shrink-0 font-mono text-label-sm uppercase text-accent hover:underline">Sign out</button>
        </div>
      </aside>

      <main className="flex w-full max-w-6xl flex-1 flex-col gap-8 p-4 sm:p-6 md:p-10">
        <Outlet />
      </main>
    </div>
  );
}
