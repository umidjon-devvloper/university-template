import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["TEACHER", "ADMIN"]);
  const { id } = await params;
  const job = await prisma.bulkJob.findUnique({ where: { id } });
  if (!job || job.teacherId !== user.id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({
    id: job.id,
    status: job.status,
    title: job.title,
    totalFiles: job.totalFiles,
    okCount: job.okCount,
    errorCount: job.errorCount,
    results: JSON.parse(job.results || "[]"),
  });
}
