"use client";
import { useEffect, useState } from "react";
import { StatCard, StatusBadge } from "@/components/Shell";
import { Download, FileWarning } from "lucide-react";

type Row = { filename: string; studentName: string; status: "OK" | "ERROR"; generatedPath?: string; errors: string[]; extractedValues?: Record<string, any> };

export function ResultsView({ jobId }: { jobId: string }) {
  const [data, setData] = useState<{ status: string; totalFiles: number; okCount: number; errorCount: number; results: Row[] } | null>(null);
  const [filter, setFilter] = useState<"all" | "ok" | "error">("all");

  useEffect(() => {
    let stopped = false;
    async function tick() {
      const r = await fetch(`/api/teacher/bulk/${jobId}`);
      if (!r.ok) return;
      const j = await r.json();
      if (stopped) return;
      setData(j);
      if (j.status !== "DONE" && j.status !== "FAILED") setTimeout(tick, 1500);
    }
    tick();
    return () => { stopped = true; };
  }, [jobId]);

  if (!data) return (
    <div className="card mt-6 flex items-center gap-3 text-gray-500">
      <div className="animate-spin w-4 h-4 border-2 border-brand-500 border-t-transparent rounded-full" />
      Yuklanmoqda...
    </div>
  );

  const rows = data.results.filter((r) => filter === "all" ? true : filter === "ok" ? r.status === "OK" : r.status === "ERROR");

  return (
    <div>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Holat" value={<StatusBadge status={data.status} />} icon="activity" />
        <StatCard label="Jami fayllar" value={data.totalFiles} icon="files" />
        <StatCard label="Muvaffaqiyatli" value={data.okCount} icon="check-circle" tone="green" />
        <StatCard label="Xato" value={data.errorCount} icon="alert" tone={data.errorCount > 0 ? "red" : "default"} />
      </div>

      <div className="flex flex-wrap gap-2 mt-6">
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")} label={`Hammasi (${data.results.length})`} />
        <FilterChip active={filter === "ok"} onClick={() => setFilter("ok")} label={`Faqat OK (${data.okCount})`} tone="green" />
        <FilterChip active={filter === "error"} onClick={() => setFilter("error")} label={`Faqat xato (${data.errorCount})`} tone="red" />
      </div>

      <div className="card mt-4 p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="table-header">
            <tr>
              <th className="px-4 py-3 text-left">Talaba</th>
              <th className="px-4 py-3 text-left">Fayl</th>
              <th className="px-4 py-3 text-left">Holat</th>
              <th className="px-4 py-3 text-left">Xatolar</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="table-row align-top">
                <td className="px-4 py-3.5 font-medium text-gray-900">{r.studentName}</td>
                <td className="px-4 py-3.5 text-gray-500 font-mono text-xs">{r.filename}</td>
                <td className="px-4 py-3.5"><StatusBadge status={r.status} /></td>
                <td className="px-4 py-3.5">
                  {r.errors.length > 0 ? (
                    <ul className="space-y-1">
                      {r.errors.map((e, j) => (
                        <li key={j} className="flex items-start gap-1.5 text-red-700 text-xs">
                          <FileWarning className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                          <span>{e}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <span className="text-gray-400">—</span>}
                </td>
                <td className="px-4 py-3.5 text-right">
                  {r.generatedPath && (
                    <a href={`/api/files/${encodeURIComponent(r.generatedPath)}`} className="inline-flex items-center gap-1.5 text-brand-600 hover:text-brand-700 text-sm font-medium">
                      <Download className="w-4 h-4" />
                      Yuklab olish
                    </a>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td className="px-4 py-10 text-center text-gray-500" colSpan={5}>Natija yoʻq</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FilterChip({ active, onClick, label, tone }: { active: boolean; onClick: () => void; label: string; tone?: "green" | "red" }) {
  const base = "px-4 py-2 rounded-lg text-sm font-medium transition-all border";
  const inactive = tone === "green" ? "border-green-200 text-green-700 bg-white hover:bg-green-50"
    : tone === "red" ? "border-red-200 text-red-700 bg-white hover:bg-red-50"
    : "border-gray-200 text-gray-700 bg-white hover:bg-gray-50";
  const activeCls = tone === "green" ? "bg-green-600 text-white border-green-600 shadow-lift"
    : tone === "red" ? "bg-red-600 text-white border-red-600 shadow-lift"
    : "bg-brand-600 text-white border-brand-600 shadow-lift";
  return <button className={`${base} ${active ? activeCls : inactive}`} onClick={onClick}>{label}</button>;
}
