import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell, PageHeader } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import Link from "next/link";
import { Plus, FileText, Grid, ChevronRight } from "lucide-react";

export default async function TemplatesList() {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");
  const templates = await prisma.template.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" } });
  return (
    <Shell user={user} nav={teacherNav}>
      <PageHeader
        title="Shablonlar"
        subtitle="Word va Excel shablonlaringiz kutubxonasi"
        action={<Link href="/teacher/templates/new" className="btn btn-primary"><Plus className="w-4 h-4" />Yangi shablon</Link>}
      />
      {templates.length === 0 ? (
        <div className="card text-center py-16">
          <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 mx-auto flex items-center justify-center">
            <FileText className="w-7 h-7" />
          </div>
          <h3 className="mt-4 font-semibold">Hali shablon yoʻq</h3>
          <p className="mt-1 text-sm text-gray-500">Birinchi DOCX yoki XLSX shablonni yuklang.</p>
          <Link href="/teacher/templates/new" className="btn btn-primary mt-5 inline-flex"><Plus className="w-4 h-4" />Shablon yuklash</Link>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="table-header">
              <tr>
                <th className="px-4 py-3 text-left">Nomi</th>
                <th className="px-4 py-3 text-left">Format</th>
                <th className="px-4 py-3 text-left">Maydonlar</th>
                <th className="px-4 py-3 text-left">Sana</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {templates.map((t) => {
                const fields = JSON.parse(t.fields || "[]") as Array<{ key: string }>;
                return (
                  <tr key={t.id} className="table-row">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center flex-shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <span className="font-medium text-gray-900">{t.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5"><span className="badge badge-gray">{t.format.toUpperCase()}</span></td>
                    <td className="px-4 py-3.5 text-gray-600"><span className="inline-flex items-center gap-1"><Grid className="w-3.5 h-3.5" />{fields.length} ta</span></td>
                    <td className="px-4 py-3.5 text-gray-500">{t.createdAt.toISOString().slice(0, 10)}</td>
                    <td className="px-4 py-3.5 text-right">
                      <Link href={`/teacher/templates/${t.id}`} className="inline-flex items-center gap-1 text-brand-600 hover:text-brand-700 text-sm font-medium">
                        Ochish <ChevronRight className="w-4 h-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
