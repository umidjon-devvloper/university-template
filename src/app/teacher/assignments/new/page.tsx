import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import { NewAssignmentForm } from "./form";



export default async function NewAssignment() {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");
  const templates = await prisma.template.findMany({ where: { ownerId: user.id } });
  return (
    <Shell user={user} nav={teacherNav}>
      <h1 className="text-2xl font-bold">Yangi topshiriq</h1>
      <NewAssignmentForm templates={templates.map((t) => ({ id: t.id, name: t.name, fields: JSON.parse(t.fields || "[]") }))} />
    </Shell>
  );
}
