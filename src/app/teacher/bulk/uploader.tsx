"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileArchive, FileCheck } from "lucide-react";

export function BulkUploader({ templates }: { templates: Array<{ id: string; name: string; format: string }> }) {
  const [title, setTitle] = useState("");
  const [templateId, setTemplateId] = useState(templates[0]?.id || "");
  const [zip, setZip] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!zip) return setErr("ZIP faylni tanlang");
    setErr("");
    setLoading(true);
    const fd = new FormData();
    fd.append("title", title || `Partiyali tekshiruv ${new Date().toLocaleString("uz-UZ")}`);
    fd.append("templateId", templateId);
    fd.append("zip", zip);
    const res = await fetch("/api/teacher/bulk", { method: "POST", body: fd });
    setLoading(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      return setErr(j.error || "Xato");
    }
    const j = await res.json();
    router.push(`/teacher/bulk/${j.id}`);
  }

  return (
    <form onSubmit={submit} className="card max-w-3xl space-y-5">
      <div>
        <label className="label">Tekshiruv nomi (ixtiyoriy)</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Masalan: 714-24 guruh — Laboratoriya 3" />
      </div>
      <div>
        <label className="label">Shablon</label>
        <select className="input" value={templateId} onChange={(e) => setTemplateId(e.target.value)} required>
          <option value="">— tanlang —</option>
          {templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.format.toUpperCase()})</option>)}
        </select>
        {templates.length === 0 && (
          <p className="text-sm text-red-600 mt-2 flex items-center gap-1.5">
            <FileCheck className="w-4 h-4" />Avval shablon yuklang.
          </p>
        )}
      </div>
      <div>
        <label className="label">ZIP arxiv</label>
        <label className="flex items-center gap-3 border-2 border-dashed border-gray-200 rounded-xl p-5 bg-gray-50/50 cursor-pointer hover:border-brand-300 hover:bg-brand-50/50 transition-all">
          <div className="w-11 h-11 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center flex-shrink-0">
            <FileArchive className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-gray-900">{zip ? zip.name : "Faylni tanlang yoki shu yerga tashlang"}</div>
            <div className="text-xs text-gray-500 mt-0.5">
              Fayl nomi talaba ismi sifatida ishlatiladi (<code>Aziza_Karimova.docx</code>). Qoʻllab-quvvatlanadi: .docx, .xlsx, .txt
            </div>
          </div>
          <input type="file" accept=".zip" onChange={(e) => setZip(e.target.files?.[0] || null)} required className="hidden" />
        </label>
      </div>
      {err && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{err}</div>}
      <button className="btn btn-primary" disabled={loading || !templateId}>
        <Upload className="w-4 h-4" />
        {loading ? "Qayta ishlanmoqda..." : "Yuklash va tekshirish"}
      </button>
    </form>
  );
}
