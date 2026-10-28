import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell, PageHeader, StatCard } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import Link from "next/link";
import { Plus, Upload } from "lucide-react";

export default async function TeacherHome() {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");

  const [tpl, asg, sub, pending] = await Promise.all([
    prisma.template.count({ where: { ownerId: user.id } }),
    prisma.assignment.count({ where: { teacherId: user.id } }),
    prisma.submission.count({ where: { assignment: { teacherId: user.id } } }),
    prisma.submission.count({
      where: { assignment: { teacherId: user.id }, status: { in: ["SUBMITTED", "READY", "UNDER_REVIEW"] } },
    }),
  ]);

  return (
    <Shell user={user} nav={teacherNav}>
      <PageHeader
        title="O'qituvchi paneli"
        subtitle="Shablonlar, topshiriqlar va talaba ishlarining umumiy ko'rinishi"
        action={
          <div className="flex gap-2">
            <Link href="/teacher/templates/new" className="btn btn-secondary"><Plus className="w-4 h-4" />Yangi shablon</Link>
            <Link href="/teacher/bulk" className="btn btn-primary"><Upload className="w-4 h-4" />Partiyali yuklash</Link>
          </div>
        }
      />
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Mening shablonlarim" value={tpl} icon="file" tone="brand" />
        <StatCard label="Mening topshiriqlarim" value={asg} icon="clipboard" />
        <StatCard label="Yuborilgan ishlar" value={sub} icon="inbox" />
        <StatCard label="Tekshirish kutilmoqda" value={pending} icon="clock" tone={pending > 0 ? "amber" : "default"} />
      </div>
    </Shell>
  );
}
