import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { saveFile } from "@/lib/storage";
import { detectDocxPlaceholders } from "@/lib/documents/docx";
import path from "path";

const MAX_SIZE = 20 * 1024 * 1024;

export async function POST(req: Request) {
  const user = await requireRole(["TEACHER", "ADMIN"]);
  const form = await req.formData();
  const name = String(form.get("name") || "");
  const description = String(form.get("description") || "");
  const file = form.get("file") as File | null;
  if (!name || !file) return NextResponse.json({ error: "Nomi va fayl kerak" }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: "Fayl juda katta" }, { status: 413 });

  const ext = path.extname(file.name).toLowerCase().replace(".", "");
  if (!["docx", "xlsx"].includes(ext)) {
    return NextResponse.json({ error: "Faqat .docx va .xlsx qoʻllab-quvvatlanadi" }, { status: 400 });
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const storedPath = await saveFile("templates", file.name, buf);

  let fields: Array<{ key: string; label: string; type: string; required: boolean }> = [];
  if (ext === "docx") {
    const keys = await detectDocxPlaceholders(buf);
    fields = keys.map((k) => ({ key: k, label: k, type: "text", required: false }));
  }

  const tpl = await prisma.template.create({
    data: {
      name,
      description,
      ownerId: user.id,
      format: ext,
      storagePath: storedPath,
      fields: JSON.stringify(fields),
    },
  });
  await prisma.auditLog.create({ data: { userId: user.id, action: "TEMPLATE_CREATE", entity: "Template", entityId: tpl.id } });
  return NextResponse.json({ id: tpl.id, fields });
}
