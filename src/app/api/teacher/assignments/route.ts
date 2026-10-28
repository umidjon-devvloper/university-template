import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const user = await requireRole(["TEACHER", "ADMIN"]);
  const body = await req.json();
  const { title, description, templateId, dueDate, formSchema } = body;
  if (!title) return NextResponse.json({ error: "Nomi kerak" }, { status: 400 });
  const a = await prisma.assignment.create({
    data: {
      title,
      description,
      teacherId: user.id,
      templateId: templateId || null,
      dueDate: dueDate ? new Date(dueDate) : null,
      formSchema: JSON.stringify(formSchema || []),
    },
  });
  return NextResponse.json({ id: a.id });
}
