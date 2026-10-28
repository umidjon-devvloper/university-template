import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell, PageHeader, StatCard } from "@/components/Shell";
import { adminNav } from "@/lib/nav";

export default async function AdminHome() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") redirect("/login");

  const [users, templates, assignments, submissions] = await Promise.all([
    prisma.user.count(),
    prisma.template.count(),
    prisma.assignment.count(),
    prisma.submission.count(),
  ]);

  return (
    <Shell user={user} nav={adminNav}>
      <PageHeader title="Admin paneli" subtitle="Platformaning umumiy ko'rinishi" />
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Foydalanuvchilar" value={users} icon="users" tone="brand" />
        <StatCard label="Shablonlar" value={templates} icon="file" />
        <StatCard label="Topshiriqlar" value={assignments} icon="clipboard" />
        <StatCard label="Yuborilgan ishlar" value={submissions} icon="inbox" />
      </div>
    </Shell>
  );
}
