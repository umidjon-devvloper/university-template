import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect, notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import { TemplateFieldsEditor } from "./editor";



export default async function TemplateDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");
  const { id } = await params;
  const tpl = await prisma.template.findUnique({ where: { id } });
  if (!tpl || tpl.ownerId !== user.id) notFound();
  const fields = JSON.parse(tpl.fields || "[]");
  return (
    <Shell user={user} nav={teacherNav}>
      <h1 className="text-2xl font-bold">{tpl.name}</h1>
      <p className="mt-1 text-sm text-gray-600">Format: {tpl.format} · {tpl.description || "—"}</p>
      <TemplateFieldsEditor templateId={tpl.id} initialFields={fields} />
    </Shell>
  );
}
