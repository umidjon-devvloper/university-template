import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell, PageHeader } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import Link from "next/link";
import { Plus, ChevronRight, ClipboardList } from "lucide-react";

export default async function Assignments() {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");
  const list = await prisma.assignment.findMany({
    where: { teacherId: user.id },
    include: { _count: { select: { submissions: true } }, template: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <Shell user={user} nav={teacherNav}>
      <PageHeader
        title="Topshiriqlar"
        subtitle="Talabalar uchun yaratgan topshiriqlaringiz"
        action={<Link href="/teacher/assignments/new" className="btn btn-primary"><Plus className="w-4 h-4" />Yangi topshiriq</Link>}
      />
      {list.length === 0 ? (
        <div className="card text-center py-16">
          <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 mx-auto flex items-center justify-center">
            <ClipboardList className="w-7 h-7" />
          </div>
          <h3 className="mt-4 font-semibold">Hali topshiriq yoʻq</h3>
          <p className="mt-1 text-sm text-gray-500">Shablon tanlab birinchi topshiriqni yarating.</p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="table-header">
              <tr>
                <th className="px-4 py-3 text-left">Nomi</th>
                <th className="px-4 py-3 text-left">Shablon</th>
                <th className="px-4 py-3 text-left">Yuborilgan</th>
                <th className="px-4 py-3 text-left">Muddat</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} className="table-row">
                  <td className="px-4 py-3.5 font-medium text-gray-900">{a.title}</td>
                  <td className="px-4 py-3.5 text-gray-600">{a.template?.name || "—"}</td>
                  <td className="px-4 py-3.5">{a._count.submissions}</td>
                  <td className="px-4 py-3.5 text-gray-500">{a.dueDate ? a.dueDate.toISOString().slice(0, 10) : "—"}</td>
                  <td className="px-4 py-3.5 text-right">
                    <Link href={`/teacher/assignments/${a.id}`} className="inline-flex items-center gap-1 text-brand-600 hover:text-brand-700 text-sm font-medium">
                      Ko'rish <ChevronRight className="w-4 h-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
