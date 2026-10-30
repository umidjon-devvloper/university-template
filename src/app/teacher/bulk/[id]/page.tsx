import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect, notFound } from "next/navigation";
import { Shell, PageHeader } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import { ResultsView } from "./view";

export default async function BulkDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");
  const { id } = await params;
  const job = await prisma.bulkJob.findUnique({ where: { id } });
  if (!job || job.teacherId !== user.id) notFound();
  return (
    <Shell user={user} nav={teacherNav}>
      <PageHeader
        title={job.title}
        subtitle={`Partiyali tekshiruv natijalari · ${job.createdAt.toISOString().slice(0, 16).replace("T", " ")}`}
      />
      <ResultsView jobId={job.id} />
    </Shell>
  );
}
