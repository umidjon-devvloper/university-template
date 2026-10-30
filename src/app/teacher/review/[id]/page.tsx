import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect, notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { teacherNav } from "@/lib/nav";
import { ReviewPanel } from "./panel";



export default async function ReviewDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "TEACHER") redirect("/login");
  const { id } = await params;
  const s = await prisma.submission.findUnique({
    where: { id },
    include: { student: true, assignment: { include: { template: true } }, reviews: { include: { reviewer: true }, orderBy: { createdAt: "desc" } } },
  });
  if (!s || s.assignment.teacherId !== user.id) notFound();

  const formData = JSON.parse(s.formData || "{}");

  return (
    <Shell user={user} nav={teacherNav}>
      <h1 className="text-2xl font-bold">{s.assignment.title}</h1>
      <p className="text-sm text-gray-600 mt-1">Talaba: {s.student.fullName} ({s.student.email})</p>
      <p className="text-sm text-gray-500 mt-1">Holat: <span className="badge bg-gray-100">{s.status}</span></p>

      <div className="grid lg:grid-cols-2 gap-6 mt-6">
        <div className="card">
          <h3 className="font-semibold">Yuborilgan ma'lumotlar</h3>
          <dl className="mt-3 text-sm space-y-1">
            {Object.entries(formData).map(([k, v]) => (
              <div key={k} className="flex gap-2"><dt className="text-gray-500 min-w-32">{k}:</dt><dd className="font-medium">{String(v)}</dd></div>
            ))}
            {Object.keys(formData).length === 0 && <div className="text-gray-500">Forma to'ldirilmagan</div>}
          </dl>
          {s.uploadedFilePath && (
            <a className="btn btn-secondary mt-4" href={`/api/files/${encodeURIComponent(s.uploadedFilePath)}`}>Yuklangan fayl</a>
          )}
        </div>
        <div className="card">
          <h3 className="font-semibold">Shablondan tayyorlangan hujjat</h3>
          <p className="text-sm text-gray-600 mt-1">Shablon: {s.assignment.template?.name || "—"}</p>
          {s.generatedFilePath ? (
            <a className="btn btn-primary mt-4" href={`/api/files/${encodeURIComponent(s.generatedFilePath)}`}>Yuklab olish</a>
          ) : (
            <p className="text-sm text-gray-500 mt-3">Hali tayyorlanmagan</p>
          )}
          {s.errorMessage && <p className="text-xs text-red-600 mt-2">{s.errorMessage}</p>}
        </div>
      </div>

      <ReviewPanel submissionId={s.id} />

      {s.reviews.length > 0 && (
        <div className="mt-8">
          <h3 className="font-semibold">Oldingi izohlar</h3>
          <div className="mt-3 space-y-2">
            {s.reviews.map((r) => (
              <div key={r.id} className="card">
                <div className="text-sm"><strong>{r.reviewer.fullName}</strong> · {r.action}{r.grade !== null ? ` · Baho: ${r.grade}` : ""}</div>
                {r.comment && <p className="text-sm text-gray-700 mt-1">{r.comment}</p>}
                <div className="text-xs text-gray-500 mt-1">{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Shell>
  );
}
