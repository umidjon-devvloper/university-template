"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileArchive, FileCheck, X } from "lucide-react";

export function BulkUploader({ templates }: { templates: Array<{ id: string; name: string; format: string }> }) {
  const [title, setTitle] = useState("");
  const [templateId, setTemplateId] = useState(templates[0]?.id || "");
  const [files, setFiles] = useState<File[]>([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  function addFiles(list: FileList | null) {
    if (!list) return;
    const added = Array.from(list);
    setFiles((prev) => {
      const map = new Map(prev.map((f) => [f.name + f.size, f]));
      for (const f of added) map.set(f.name + f.size, f);
      return Array.from(map.values());
    });
  }

  function removeFile(idx: number) {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0) return setErr("Kamida bitta fayl tanlang");
    setErr("");
    setLoading(true);
    const fd = new FormData();
    fd.append("title", title || `Partiyali tekshiruv ${new Date().toLocaleString("uz-UZ")}`);
    fd.append("templateId", templateId);
    for (const f of files) fd.append("files", f);
    const res = await fetch("/api/teacher/bulk", { method: "POST", body: fd });
    setLoading(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      return setErr(j.error || "Xato");
    }
    const j = await res.json();
    router.push(`/teacher/bulk/${j.id}`);
  }

  const totalSize = files.reduce((s, f) => s + f.size, 0);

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
        <label className="label">Talaba fayllari</label>
        <label className="flex items-center gap-3 border-2 border-dashed border-gray-200 rounded-xl p-5 bg-gray-50/50 cursor-pointer hover:border-brand-300 hover:bg-brand-50/50 transition-all"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
        >
          <div className="w-11 h-11 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center flex-shrink-0">
            <FileArchive className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-gray-900">
              {files.length > 0 ? `${files.length} ta fayl tanlandi` : "Fayllarni tanlang yoki shu yerga tashlang"}
            </div>
            <div className="text-xs text-gray-500 mt-0.5">
              Talaba hujjatlari: <strong>.docx</strong> (yoki ichida .docx boʻlgan .zip). Har bir faylning matni saqlanib, shablon stillari qoʻllanadi. PDF toʻgʻrilanmaydi. Fayl nomi talaba ismi sifatida ishlatiladi (<code>Aziza_Karimova.docx</code>).
            </div>
          </div>
          <input
            type="file"
            accept=".zip,.docx,.xlsx,.txt,.pdf"
            multiple
            onChange={(e) => addFiles(e.target.files)}
            className="hidden"
          />
        </label>

        {files.length > 0 && (
          <div className="mt-3 rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
            {files.map((f, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="flex-1 truncate font-mono text-xs text-gray-700">{f.name}</span>
                <span className="text-xs text-gray-500">{(f.size / 1024).toFixed(1)} KB</span>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="w-6 h-6 rounded hover:bg-red-50 text-gray-400 hover:text-red-600 flex items-center justify-center"
                  aria-label="Olib tashlash"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <div className="px-3 py-2 text-xs text-gray-500 bg-gray-50 flex justify-between">
              <span>Jami: {files.length} ta</span>
              <span>{(totalSize / 1024 / 1024).toFixed(2)} MB</span>
            </div>
          </div>
        )}
      </div>
      {err && <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{err}</div>}
      <button className="btn btn-primary" disabled={loading || !templateId}>
        <Upload className="w-4 h-4" />
        {loading ? "Qayta ishlanmoqda..." : "Yuklash va tekshirish"}
      </button>
    </form>
  );
}
