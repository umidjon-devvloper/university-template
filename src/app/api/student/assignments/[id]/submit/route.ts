import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { saveFile } from "@/lib/storage";
import { generateSubmissionDocument } from "@/lib/documents/generate";
import path from "path";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["STUDENT"]);
  const { id } = await params;
  const assignment = await prisma.assignment.findUnique({ where: { id } });
  if (!assignment) return NextResponse.json({ error: "Topshiriq topilmadi" }, { status: 404 });

  const form = await req.formData();
  const valuesRaw = String(form.get("values") || "{}");
  let values: Record<string, any> = {};
  try { values = JSON.parse(valuesRaw); } catch { return NextResponse.json({ error: "Noto'g'ri forma" }, { status: 400 }); }

  const file = form.get("file") as File | null;
  let uploadedPath: string | null = null;
  if (file && file.size > 0) {
    if (file.size > 20 * 1024 * 1024) return NextResponse.json({ error: "Fayl juda katta" }, { status: 413 });
    const ext = path.extname(file.name).toLowerCase().replace(".", "");
    if (!["docx", "xlsx", "pdf"].includes(ext)) return NextResponse.json({ error: "Format qoʻllab-quvvatlanmaydi" }, { status: 400 });
    const buf = Buffer.from(await file.arrayBuffer());
    uploadedPath = await saveFile("submissions", file.name, buf);
  }

  // Find or create submission
  const existing = await prisma.submission.findFirst({ where: { assignmentId: assignment.id, studentId: user.id } });
  const sub = existing
    ? await prisma.submission.update({
        where: { id: existing.id },
        data: { formData: JSON.stringify(values), uploadedFilePath: uploadedPath || existing.uploadedFilePath, status: "SUBMITTED" },
      })
    : await prisma.submission.create({
        data: { assignmentId: assignment.id, studentId: user.id, formData: JSON.stringify(values), uploadedFilePath: uploadedPath, status: "SUBMITTED" },
      });

  // Generate the document now (small docs — synchronous is fine; move to a job queue for scale)
  try {
    await generateSubmissionDocument(sub.id);
  } catch (e: any) {
    // generate function already set FAILED status + errorMessage
  }

  return NextResponse.json({ id: sub.id });
}
