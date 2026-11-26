"use client";
import { useEffect, useState } from "react";
import { StatCard } from "@/components/Shell";
import { Download, FileWarning, CheckCircle2, Wand2 } from "lucide-react";

type BulkStatus = "MATCHED" | "FIXED" | "ERROR";
type StyleSummary = {
  fontFamily: string | null;
  fontSizePt: number | null;
  lineSpacing: number | null;
  firstLineIndentCm: number | null;
  margins: { topCm?: number; rightCm?: number; bottomCm?: number; leftCm?: number } | null;
  pageNumbering: boolean;
  pageNumberLocation: "header" | "footer" | null;
  headings: { level: number; fontSizePt?: number; bold?: boolean }[];
};
type Row = {
  filename: string;
  studentName: string;
  status: BulkStatus;
  generatedPath?: string;
  appliedFixes?: string[];
  errors: string[];
  rules?: StyleSummary;
  before?: StyleSummary;
};

export function ResultsView({ jobId }: { jobId: string }) {
  const [data, setData] = useState<{ status: string; totalFiles: number; okCount: number; errorCount: number; results: Row[] } | null>(null);
  const [filter, setFilter] = useState<"all" | "matched" | "fixed" | "error">("all");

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

  const matchedCount = data.results.filter((r) => r.status === "MATCHED").length;
  const fixedCount = data.results.filter((r) => r.status === "FIXED").length;
  const errorCount = data.results.filter((r) => r.status === "ERROR").length;

  // The template rules are the same for every file — grab the first available.
  const rules = data.results.find((r) => r.rules)?.rules;

  const rows = data.results.filter((r) =>
    filter === "all" ? true :
    filter === "matched" ? r.status === "MATCHED" :
    filter === "fixed" ? r.status === "FIXED" :
    r.status === "ERROR"
  );

  return (
    <div>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Jami fayllar" value={data.totalFiles} icon="files" />
        <StatCard label="Mos (oʻzgarishsiz)" value={matchedCount} icon="check-circle" tone="green" />
        <StatCard label="Toʻgʻrilandi" value={fixedCount} icon="activity" tone="default" />
        <StatCard label="Xato" value={errorCount} icon="alert" tone={errorCount > 0 ? "red" : "default"} />
      </div>

      {rules && <TemplateRules rules={rules} />}

      <div className="flex flex-wrap gap-2 mt-6">
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")} label={`Hammasi (${data.results.length})`} />
        <FilterChip active={filter === "matched"} onClick={() => setFilter("matched")} label={`Mos (${matchedCount})`} tone="green" />
        <FilterChip active={filter === "fixed"} onClick={() => setFilter("fixed")} label={`Toʻgʻrilandi (${fixedCount})`} tone="brand" />
        <FilterChip active={filter === "error"} onClick={() => setFilter("error")} label={`Xato (${errorCount})`} tone="red" />
      </div>

      {fixedCount > 0 && filter !== "error" && (
        <div className="mt-4 rounded-lg bg-brand-50 border border-brand-200 px-4 py-3 flex items-start gap-3">
          <Wand2 className="w-5 h-5 text-brand-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-brand-900">
            <strong>{fixedCount} ta fayl</strong> shablon formatlash qoidalariga mos emas edi — har bir talabaning <strong>oʻz matni saqlangan holda</strong> shablon stillari qoʻllanildi. Toʻgʻrilangan hujjatlarni jadvaldan yuklab oling.
          </div>
        </div>
      )}

      <div className="card mt-4 p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="table-header">
            <tr>
              <th className="px-4 py-3 text-left">Talaba</th>
              <th className="px-4 py-3 text-left">Fayl</th>
              <th className="px-4 py-3 text-left">Holat</th>
              <th className="px-4 py-3 text-left">Tafsilot</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="table-row align-top">
                <td className="px-4 py-3.5 font-medium text-gray-900">{r.studentName}</td>
                <td className="px-4 py-3.5 text-gray-500 font-mono text-xs">{r.filename}</td>
                <td className="px-4 py-3.5"><StatusPill status={r.status} /></td>
                <td className="px-4 py-3.5">
                  {r.status === "MATCHED" && (
                    <span className="inline-flex items-center gap-1.5 text-green-700 text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Format allaqachon shablonga mos
                    </span>
                  )}
                  {r.status === "FIXED" && (r.appliedFixes?.length ?? 0) > 0 && (
                    <div className="text-xs">
                      <div className="text-brand-700 font-medium mb-1">Qoʻllanilgan toʻgʻrilashlar:</div>
                      <ul className="space-y-0.5">
                        {r.appliedFixes!.map((f, j) => (
                          <li key={j} className="text-gray-600">• {f}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {r.errors.length > 0 && (
                    <ul className="space-y-1 mt-1">
                      {r.errors.map((e, j) => (
                        <li key={j} className="flex items-start gap-1.5 text-red-700 text-xs">
                          <FileWarning className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                          <span>{e}</span>
                        </li>
                      ))}
                    </ul>
                  )}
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

function TemplateRules({ rules }: { rules: StyleSummary }) {
  const items: string[] = [];
  if (rules.fontFamily) items.push(`Shrift: ${rules.fontFamily}`);
  if (rules.fontSizePt != null) items.push(`Oʻlcham: ${rules.fontSizePt}pt`);
  if (rules.lineSpacing != null) items.push(`Qator oraligʻi: ${rules.lineSpacing}`);
  if (rules.firstLineIndentCm != null) items.push(`Abzats: ${rules.firstLineIndentCm}sm`);
  if (rules.margins) {
    const m = rules.margins;
    items.push(`Chegaralar: ${m.leftCm ?? "?"}/${m.rightCm ?? "?"}/${m.topCm ?? "?"}/${m.bottomCm ?? "?"}sm (chap/oʻng/yuqori/past)`);
  }
  if (rules.pageNumbering) items.push(`Sahifa raqami: ${rules.pageNumberLocation === "header" ? "yuqorida" : "pastda"}`);
  for (const h of rules.headings) items.push(`Sarlavha ${h.level}: ${h.fontSizePt ?? "?"}pt${h.bold ? " qalin" : ""}`);

  if (items.length === 0) return null;
  return (
    <div className="card mt-4 bg-gray-50/60">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">Shablon formatlash qoidalari</div>
      <div className="flex flex-wrap gap-2">
        {items.map((t, i) => (
          <span key={i} className="badge bg-white border border-gray-200 text-gray-700">{t}</span>
        ))}
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: BulkStatus }) {
  if (status === "MATCHED") return <span className="badge bg-green-100 text-green-700">Mos</span>;
  if (status === "FIXED") return <span className="badge bg-brand-100 text-brand-700">Toʻgʻrilandi</span>;
  return <span className="badge bg-red-100 text-red-700">Xato</span>;
}

function FilterChip({ active, onClick, label, tone }: { active: boolean; onClick: () => void; label: string; tone?: "green" | "red" | "brand" }) {
  const base = "px-4 py-2 rounded-lg text-sm font-medium transition-all border";
  const inactive =
    tone === "green" ? "border-green-200 text-green-700 bg-white hover:bg-green-50" :
    tone === "red" ? "border-red-200 text-red-700 bg-white hover:bg-red-50" :
    tone === "brand" ? "border-brand-200 text-brand-700 bg-white hover:bg-brand-50" :
    "border-gray-200 text-gray-700 bg-white hover:bg-gray-50";
  const activeCls =
    tone === "green" ? "bg-green-600 text-white border-green-600 shadow-lift" :
    tone === "red" ? "bg-red-600 text-white border-red-600 shadow-lift" :
    tone === "brand" ? "bg-brand-600 text-white border-brand-600 shadow-lift" :
    "bg-gray-900 text-white border-gray-900 shadow-lift";
  return <button className={`${base} ${active ? activeCls : inactive}`} onClick={onClick}>{label}</button>;
}
