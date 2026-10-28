"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewTemplatePage() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setErr("Shablon faylini tanlang");
    setErr("");
    setLoading(true);
    const fd = new FormData();
    fd.append("name", name);
    fd.append("description", description);
    fd.append("file", file);
    const res = await fetch("/api/teacher/templates", { method: "POST", body: fd });
    setLoading(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      return setErr(j.error || "Xato");
    }
    const j = await res.json();
    router.push(`/teacher/templates/${j.id}`);
  }

  return (
    <main className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold">Yangi shablon yuklash</h1>
      <p className="mt-2 text-sm text-gray-600">
        DOCX yoki XLSX fayl yuklang. Fayl ichida <code>{"{{"}field_name{"}}"}</code> ko'rinishidagi placeholderlar avtomatik aniqlanadi.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div><label className="label">Nomi</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div><label className="label">Tavsif</label><textarea className="input" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} /></div>
        <div><label className="label">Fayl (.docx yoki .xlsx)</label><input type="file" accept=".docx,.xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)} required /></div>
        {err && <div className="text-sm text-red-600">{err}</div>}
        <button className="btn btn-primary" disabled={loading}>{loading ? "Yuklanmoqda..." : "Yuklash"}</button>
      </form>
    </main>
  );
}
