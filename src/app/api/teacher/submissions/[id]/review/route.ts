import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["TEACHER", "ADMIN"]);
  const { grade, comment, action } = await req.json();
  const { id } = await params;
  const sub = await prisma.submission.findUnique({ where: { id }, include: { assignment: true } });
  if (!sub || sub.assignment.teacherId !== user.id) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const nextStatus = action === "RETURN" ? "RETURNED" : action === "REJECT" ? "FAILED" : "GRADED";

  await prisma.$transaction([
    prisma.review.create({
      data: { submissionId: sub.id, reviewerId: user.id, grade: grade ?? null, comment: comment || null, action },
    }),
    prisma.submission.update({ where: { id: sub.id }, data: { status: nextStatus, grade: grade ?? sub.grade } }),
  ]);
  return NextResponse.json({ ok: true });
}
