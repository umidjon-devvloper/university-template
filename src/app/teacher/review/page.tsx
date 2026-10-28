import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell, PageHeader, StatusBadge } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import Link from "next/link";
import { ChevronRight, CheckSquare } from "lucide-react";

export default async function ReviewQueue() {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");
  const submissions = await prisma.submission.findMany({
    where: { assignment: { teacherId: user.id } },
    include: { student: true, assignment: true },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  return (
    <Shell user={user} nav={teacherNav}>
      <PageHeader title="Tekshirish navbati" subtitle="Talabalar yuborgan topshiriqlar roʻyxati" />
      {submissions.length === 0 ? (
        <div className="card text-center py-16">
          <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 mx-auto flex items-center justify-center">
            <CheckSquare className="w-7 h-7" />
          </div>
          <h3 className="mt-4 font-semibold">Hali hech kim topshirmagan</h3>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="table-header">
              <tr>
                <th className="px-4 py-3 text-left">Talaba</th>
                <th className="px-4 py-3 text-left">Topshiriq</th>
                <th className="px-4 py-3 text-left">Holat</th>
                <th className="px-4 py-3 text-left">Baho</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((s) => (
                <tr key={s.id} className="table-row">
                  <td className="px-4 py-3.5 font-medium text-gray-900">{s.student.fullName}</td>
                  <td className="px-4 py-3.5 text-gray-600">{s.assignment.title}</td>
                  <td className="px-4 py-3.5"><StatusBadge status={s.status} /></td>
                  <td className="px-4 py-3.5">{s.grade ?? "—"}</td>
                  <td className="px-4 py-3.5 text-right">
                    <Link href={`/teacher/review/${s.id}`} className="inline-flex items-center gap-1 text-brand-600 hover:text-brand-700 text-sm font-medium">
                      Ochish <ChevronRight className="w-4 h-4" />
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
