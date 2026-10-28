import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { saveFile } from "@/lib/storage";
import { processBulkJob } from "@/lib/documents/bulk";
import path from "path";

const MAX = 100 * 1024 * 1024;

export async function POST(req: Request) {
  const user = await requireRole(["TEACHER", "ADMIN"]);
  const form = await req.formData();
  const title = String(form.get("title") || "Yangi partiyali tekshiruv");
  const templateId = String(form.get("templateId") || "");
  const zip = form.get("zip") as File | null;

  if (!templateId || !zip) return NextResponse.json({ error: "Shablon va ZIP fayl kerak" }, { status: 400 });
  if (zip.size > MAX) return NextResponse.json({ error: "ZIP juda katta (100MB chegara)" }, { status: 413 });
  if (path.extname(zip.name).toLowerCase() !== ".zip") return NextResponse.json({ error: "Faqat .zip qabul qilinadi" }, { status: 400 });

  const tpl = await prisma.template.findUnique({ where: { id: templateId } });
  if (!tpl || tpl.ownerId !== user.id) return NextResponse.json({ error: "Shablon topilmadi" }, { status: 404 });

  const zipBuf = Buffer.from(await zip.arrayBuffer());
  const zipPath = await saveFile("bulk-zips", zip.name, zipBuf);

  const job = await prisma.bulkJob.create({
    data: { teacherId: user.id, templateId, title, zipPath, status: "PENDING" },
  });

  // Fire-and-forget processing (small bulks run inline; a queue would scale this)
  processBulkJob(job.id).catch(() => {});

  return NextResponse.json({ id: job.id });
}
