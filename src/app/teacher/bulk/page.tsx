import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell, PageHeader, StatusBadge } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BulkUploader } from "./uploader";

export default async function BulkIndex() {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");
  const templates = await prisma.template.findMany({ where: { ownerId: user.id } });
  const jobs = await prisma.bulkJob.findMany({ where: { teacherId: user.id }, orderBy: { createdAt: "desc" }, take: 20 });
  return (
    <Shell user={user} nav={teacherNav}>
      <PageHeader
        title="Partiyali tekshirish"
        subtitle="Bir shablon va bitta ZIP arxiv — tizim 40+ talabani birdaniga qayta ishlaydi va xatolarni ko'rsatadi"
      />
      <BulkUploader templates={templates.map((t) => ({ id: t.id, name: t.name, format: t.format }))} />

      {jobs.length > 0 && (
        <>
          <h2 className="font-semibold mt-10 mb-3 text-gray-900">Oldingi tekshiruvlar</h2>
          <div className="card p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="table-header">
                <tr>
                  <th className="px-4 py-3 text-left">Nomi</th>
                  <th className="px-4 py-3 text-left">Jami</th>
                  <th className="px-4 py-3 text-left">OK</th>
                  <th className="px-4 py-3 text-left">Xato</th>
                  <th className="px-4 py-3 text-left">Holat</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id} className="table-row">
                    <td className="px-4 py-3.5 font-medium text-gray-900">{j.title}</td>
                    <td className="px-4 py-3.5">{j.totalFiles}</td>
                    <td className="px-4 py-3.5 text-green-700 font-medium">{j.okCount}</td>
                    <td className="px-4 py-3.5 text-red-600 font-medium">{j.errorCount}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={j.status} /></td>
                    <td className="px-4 py-3.5 text-right">
                      <Link href={`/teacher/bulk/${j.id}`} className="inline-flex items-center gap-1 text-brand-600 hover:text-brand-700 text-sm font-medium">
                        Natijalar <ChevronRight className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Shell>
  );
}
