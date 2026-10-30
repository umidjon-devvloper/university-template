import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { readFile } from "@/lib/storage";
import path from "path";

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { path: pathParts } = await params;
  const relPath = pathParts.join("/");

  // Permission: a file must be referenced by a Template or Submission the user is allowed to see.
  let allowed = user.role === "ADMIN";
  if (!allowed) {
    const tpl = await prisma.template.findFirst({ where: { storagePath: relPath } });
    if (tpl) allowed = tpl.ownerId === user.id;
  }
  if (!allowed) {
    const sub = await prisma.submission.findFirst({
      where: { OR: [{ uploadedFilePath: relPath }, { generatedFilePath: relPath }] },
      include: { assignment: true },
    });
    if (sub) {
      allowed = sub.studentId === user.id || sub.assignment.teacherId === user.id;
    }
  }
  if (!allowed && relPath.startsWith("bulk/")) {
    const jobId = relPath.split("/")[1];
    const job = await prisma.bulkJob.findUnique({ where: { id: jobId } });
    if (job && job.teacherId === user.id) allowed = true;
  }
  if (!allowed && relPath.startsWith("bulk-zips/")) {
    const job = await prisma.bulkJob.findFirst({ where: { zipPath: relPath } });
    if (job && job.teacherId === user.id) allowed = true;
  }
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const buf = await readFile(relPath);
  const ext = path.extname(relPath).toLowerCase();
  const mime: Record<string, string> = {
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".pdf": "application/pdf",
  };
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "content-type": mime[ext] || "application/octet-stream",
      "content-disposition": `attachment; filename="${path.basename(relPath)}"`,
    },
  });
}
