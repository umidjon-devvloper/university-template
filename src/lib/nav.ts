export type IconName =
  | "dashboard"
  | "file"
  | "layers"
  | "check"
  | "clipboard"
  | "users"
  | "sparkles"
  | "inbox"
  | "archive";

export type NavItem = { href: string; label: string; icon: IconName };

export const teacherNav: NavItem[] = [
  { href: "/teacher", label: "Dashboard", icon: "dashboard" },
  { href: "/teacher/templates", label: "Shablonlar", icon: "file" },
  { href: "/teacher/bulk", label: "Partiyali tekshirish", icon: "layers" },
  { href: "/teacher/assignments", label: "Topshiriqlar", icon: "clipboard" },
  { href: "/teacher/review", label: "Tekshirish", icon: "check" },
];

export const adminNav: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/users", label: "Foydalanuvchilar", icon: "users" },
  { href: "/admin/ai", label: "AI sozlamalari", icon: "sparkles" },
];

export const studentNav: NavItem[] = [
  { href: "/student", label: "Dashboard", icon: "dashboard" },
  { href: "/student/assignments", label: "Topshiriqlar", icon: "inbox" },
  { href: "/student/submissions", label: "Mening ishlarim", icon: "archive" },
];
