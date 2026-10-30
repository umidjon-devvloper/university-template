import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["TEACHER", "ADMIN"]);
  const body = await req.json();
  const { id } = await params;
  const tpl = await prisma.template.findUnique({ where: { id } });
  if (!tpl || tpl.ownerId !== user.id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const data: any = {};
  if (body.fields) data.fields = JSON.stringify(body.fields);
  if (body.name) data.name = body.name;
  if (body.description !== undefined) data.description = body.description;
  await prisma.template.update({ where: { id }, data });
  // Save version snapshot
  const existingVersions = await prisma.templateVersion.count({ where: { templateId: tpl.id } });
  await prisma.templateVersion.create({
    data: { templateId: tpl.id, version: existingVersions + 1, storagePath: tpl.storagePath, fields: data.fields || tpl.fields },
  });
  return NextResponse.json({ ok: true });
}
