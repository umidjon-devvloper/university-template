import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { studentNav } from "@/lib/nav";
import Link from "next/link";



export default async function StudentHome() {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT") redirect("/login");
  const assignments = await prisma.assignment.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
  const mySubs = await prisma.submission.findMany({ where: { studentId: user.id }, include: { assignment: true }, orderBy: { updatedAt: "desc" }, take: 20 });
  return (
    <Shell user={user} nav={studentNav}>
      <h1 className="text-2xl font-bold">Salom, {user.fullName}</h1>
      <h2 className="mt-6 font-semibold">Oxirgi topshiriqlar</h2>
      <div className="card mt-3 p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50"><tr><th className="px-4 py-2 text-left">Topshiriq</th><th className="px-4 py-2 text-left">Muddat</th><th></th></tr></thead>
          <tbody>
            {assignments.map((a) => (
              <tr key={a.id} className="border-t">
                <td className="px-4 py-3">{a.title}</td>
                <td className="px-4 py-3 text-gray-500">{a.dueDate?.toISOString().slice(0, 10) || "—"}</td>
                <td className="px-4 py-3 text-right"><Link href={`/student/assignments/${a.id}`} className="text-brand-600 hover:underline">Topshirish</Link></td>
              </tr>
            ))}
            {assignments.length === 0 && <tr><td className="px-4 py-6 text-center text-gray-500" colSpan={3}>Hali topshiriq yoʻq</td></tr>}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 font-semibold">Mening topshirgan ishlarim</h2>
      <div className="card mt-3 p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50"><tr><th className="px-4 py-2 text-left">Topshiriq</th><th className="px-4 py-2 text-left">Holat</th><th className="px-4 py-2 text-left">Baho</th></tr></thead>
          <tbody>
            {mySubs.map((s) => (
              <tr key={s.id} className="border-t">
                <td className="px-4 py-3">{s.assignment.title}</td>
                <td className="px-4 py-3"><span className="badge bg-gray-100">{s.status}</span></td>
                <td className="px-4 py-3">{s.grade ?? "—"}</td>
              </tr>
            ))}
            {mySubs.length === 0 && <tr><td className="px-4 py-6 text-center text-gray-500" colSpan={3}>Hali topshirmagansiz</td></tr>}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
