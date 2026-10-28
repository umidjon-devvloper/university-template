"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SessionUser } from "@/lib/auth";
import {
  LogOut,
  Sparkles,
  LayoutDashboard,
  FileText,
  Layers,
  CheckSquare,
  ClipboardList,
  Users,
  Inbox,
  Archive,
  Clock,
  Activity,
  Files,
  CheckCircle2,
  AlertCircle,
  type LucideIcon,
} from "lucide-react";
import type { NavItem, IconName } from "@/lib/nav";

export type { NavItem } from "@/lib/nav";
export type StatIcon =
  | "file" | "clipboard" | "inbox" | "clock" | "users" | "sparkles"
  | "activity" | "files" | "check-circle" | "alert" | "layers" | "archive";

const iconMap: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  file: FileText,
  layers: Layers,
  check: CheckSquare,
  "check-circle": CheckCircle2,
  clipboard: ClipboardList,
  users: Users,
  sparkles: Sparkles,
  inbox: Inbox,
  archive: Archive,
  clock: Clock,
  activity: Activity,
  files: Files,
  alert: AlertCircle,
};

export function Shell({
  user,
  nav,
  children,
}: {
  user: SessionUser;
  nav: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const roleLabel = user.role === "ADMIN" ? "Administrator" : user.role === "TEACHER" ? "O'qituvchi" : "Talaba";
  const initials = user.fullName.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen flex bg-[var(--bg)]">
      <aside className="w-64 border-r border-gray-100 bg-white hidden md:flex md:flex-col">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-gray-100">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-lift">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <div className="font-semibold text-sm">Smart Template</div>
            <div className="text-xs text-gray-500">Universitet platformasi</div>
          </div>
        </div>
        <nav className="p-3 space-y-1 flex-1">
          {(() => {
            // Pick the single best-matching nav item: longest href that is either the
            // exact pathname or a prefix. This prevents parent "Dashboard" from
            // staying active when a child like "/teacher/templates" is open.
            const match = nav
              .filter((n) => pathname === n.href || pathname?.startsWith(n.href + "/"))
              .sort((a, b) => b.href.length - a.href.length)[0];
            const activeHref = match?.href;
            return nav.map((n) => {
              const active = n.href === activeHref;
              const Icon = iconMap[n.icon] || LayoutDashboard;
              return (
                <Link key={n.href} href={n.href} className={`nav-item ${active ? "nav-item-active" : "nav-item-inactive"}`}>
                  <Icon className="w-4 h-4" strokeWidth={2} />
                  <span>{n.label}</span>
                </Link>
              );
            });
          })()}
        </nav>
        <div className="p-3 border-t border-gray-100">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-100 to-brand-200 text-brand-700 flex items-center justify-center text-sm font-semibold">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{user.fullName}</div>
              <div className="text-xs text-gray-500">{roleLabel}</div>
            </div>
          </div>
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-gray-100 bg-white/70 backdrop-blur flex items-center justify-between px-6 sticky top-0 z-10">
          <div className="text-sm text-gray-500">{roleLabel}</div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:block text-sm text-gray-700">{user.fullName}</span>
            <form action="/api/auth/logout" method="post">
              <button className="btn btn-ghost" type="submit">
                <LogOut className="w-4 h-4" />
                Chiqish
              </button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  icon: StatIcon;
  tone?: "default" | "green" | "red" | "amber" | "brand";
}) {
  const Icon = iconMap[icon] || Files;
  const tones = {
    default: "bg-gray-50 text-gray-700",
    green: "bg-green-50 text-green-700",
    red: "bg-red-50 text-red-700",
    amber: "bg-amber-50 text-amber-700",
    brand: "bg-brand-50 text-brand-700",
  };
  const valueTones = {
    default: "",
    green: "text-green-700",
    red: "text-red-600",
    amber: "text-amber-700",
    brand: "text-brand-700",
  };
  return (
    <div className="card card-hover">
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">{label}</div>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${tones[tone]}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className={`mt-3 text-3xl font-bold tracking-tight ${valueTones[tone]}`}>{value}</div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { cls: string; label: string }> = {
    OK: { cls: "badge-green", label: "OK" },
    ERROR: { cls: "badge-red", label: "Xato" },
    DONE: { cls: "badge-green", label: "Tayyor" },
    PROCESSING: { cls: "badge-amber", label: "Qayta ishlanmoqda" },
    PENDING: { cls: "badge-gray", label: "Navbatda" },
    FAILED: { cls: "badge-red", label: "Xato" },
    SUBMITTED: { cls: "badge-blue", label: "Yuborilgan" },
    READY: { cls: "badge-brand", label: "Tayyor" },
    GRADED: { cls: "badge-green", label: "Baholangan" },
    RETURNED: { cls: "badge-amber", label: "Qaytarilgan" },
    UNDER_REVIEW: { cls: "badge-purple", label: "Tekshirilmoqda" },
    DRAFT: { cls: "badge-gray", label: "Qoralama" },
    COMPLETED: { cls: "badge-green", label: "Yakunlangan" },
  };
  const s = map[status] || { cls: "badge-gray", label: status };
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
}
