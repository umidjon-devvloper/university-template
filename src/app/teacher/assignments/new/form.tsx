"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Template = { id: string; name: string; fields: Array<{ key: string; label: string; type: string; required: boolean }> };

export function NewAssignmentForm({ templates }: { templates: Template[] }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [templateId, setTemplateId] = useState(templates[0]?.id || "");
  const [dueDate, setDueDate] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const tpl = templates.find((t) => t.id === templateId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    const res = await fetch("/api/teacher/assignments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, description, templateId, dueDate: dueDate || null, formSchema: tpl?.fields || [] }),
    });
    setLoading(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      return setErr(j.error || "Xato");
    }
    const j = await res.json();
    router.push(`/teacher/assignments/${j.id}`);
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 max-w-2xl">
      <div><label className="label">Topshiriq nomi</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
      <div><label className="label">Tavsif</label><textarea className="input" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} /></div>
      <div>
        <label className="label">Shablon</label>
        <select className="input" value={templateId} onChange={(e) => setTemplateId(e.target.value)} required>
          <option value="">— tanlang —</option>
          {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        {templates.length === 0 && <p className="text-sm text-red-600 mt-1">Avval shablon yuklang.</p>}
      </div>
      <div><label className="label">Muddat</label><input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
      {tpl && tpl.fields.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-sm">Talaba formasi</h3>
          <p className="text-xs text-gray-500 mt-1">Shablon maydonlari asosida avtomatik yaratildi</p>
          <ul className="mt-3 space-y-1 text-sm">
            {tpl.fields.map((f) => <li key={f.key}>• <code>{f.key}</code> — {f.label} ({f.type}){f.required && " *"}</li>)}
          </ul>
        </div>
      )}
      {err && <div className="text-sm text-red-600">{err}</div>}
      <button className="btn btn-primary" disabled={loading || !templateId}>{loading ? "..." : "Yaratish"}</button>
    </form>
  );
}
