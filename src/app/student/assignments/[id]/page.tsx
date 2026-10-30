import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect, notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { studentNav } from "@/lib/nav";
import { SubmitForm } from "./form";



export default async function StudentAssignment({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT") redirect("/login");
  const { id } = await params;
  const a = await prisma.assignment.findUnique({ where: { id }, include: { template: true } });
  if (!a) notFound();
  const existing = await prisma.submission.findFirst({ where: { assignmentId: a.id, studentId: user.id }, orderBy: { createdAt: "desc" } });

  const schema = JSON.parse(a.formSchema || "[]");
  const prefill = existing ? JSON.parse(existing.formData || "{}") : {};

  return (
    <Shell user={user} nav={studentNav}>
      <h1 className="text-2xl font-bold">{a.title}</h1>
      <p className="text-sm text-gray-600 mt-1">{a.description}</p>
      {existing && (
        <div className="card mt-4">
          <p className="text-sm">Oxirgi topshiriq holati: <span className="badge bg-gray-100">{existing.status}</span></p>
          {existing.generatedFilePath && <a className="btn btn-secondary mt-3" href={`/api/files/${encodeURIComponent(existing.generatedFilePath)}`}>Yaratilgan hujjatni ko'rish</a>}
          {existing.errorMessage && <p className="text-xs text-red-600 mt-2">{existing.errorMessage}</p>}
        </div>
      )}
      <SubmitForm assignmentId={a.id} schema={schema} prefill={prefill} />
    </Shell>
  );
}
