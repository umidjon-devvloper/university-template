import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect, notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import Link from "next/link";



const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  SUBMITTED: "bg-blue-100 text-blue-700",
  PROCESSING: "bg-yellow-100 text-yellow-700",
  READY: "bg-indigo-100 text-indigo-700",
  UNDER_REVIEW: "bg-purple-100 text-purple-700",
  GRADED: "bg-green-100 text-green-700",
  RETURNED: "bg-orange-100 text-orange-700",
  FAILED: "bg-red-100 text-red-700",
  COMPLETED: "bg-emerald-100 text-emerald-700",
};

export default async function AssignmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");
  const { id } = await params;
  const a = await prisma.assignment.findUnique({
    where: { id },
    include: { template: true, submissions: { include: { student: true }, orderBy: { createdAt: "desc" } } },
  });
  if (!a || a.teacherId !== user.id) notFound();

  return (
    <Shell user={user} nav={teacherNav}>
      <h1 className="text-2xl font-bold">{a.title}</h1>
      <p className="text-sm text-gray-600 mt-1">{a.description}</p>
      <p className="text-sm text-gray-500 mt-1">Shablon: {a.template?.name || "—"} · Muddat: {a.dueDate?.toISOString().slice(0, 10) || "—"}</p>
      <p className="text-xs text-gray-500 mt-2">Talabalar uchun havola: <code>/student/assignments/{a.id}</code></p>

      <h2 className="font-semibold mt-8">Yuborilgan ishlar</h2>
      <div className="card mt-3 p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50"><tr><th className="px-4 py-2 text-left">Talaba</th><th className="px-4 py-2 text-left">Holat</th><th className="px-4 py-2 text-left">Baho</th><th className="px-4 py-2 text-left">Sana</th><th></th></tr></thead>
          <tbody>
            {a.submissions.map((s) => (
              <tr key={s.id} className="border-t">
                <td className="px-4 py-3">{s.student.fullName}</td>
                <td className="px-4 py-3"><span className={`badge ${statusColors[s.status] || "bg-gray-100"}`}>{s.status}</span></td>
                <td className="px-4 py-3">{s.grade ?? "—"}</td>
                <td className="px-4 py-3 text-gray-500">{s.updatedAt.toISOString().slice(0, 10)}</td>
                <td className="px-4 py-3 text-right"><Link href={`/teacher/review/${s.id}`} className="text-brand-600 hover:underline">Tekshirish</Link></td>
              </tr>
            ))}
            {a.submissions.length === 0 && <tr><td className="px-4 py-6 text-center text-gray-500" colSpan={5}>Hali topshirilmagan</td></tr>}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
