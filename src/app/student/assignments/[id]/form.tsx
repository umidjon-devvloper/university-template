"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Field = { key: string; label: string; type: string; required: boolean };

export function SubmitForm({ assignmentId, schema, prefill }: { assignmentId: string; schema: Field[]; prefill: Record<string, any> }) {
  const [values, setValues] = useState<Record<string, any>>(prefill);
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [status, setStatus] = useState("");
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setStatus("yuborilmoqda...");
    const fd = new FormData();
    fd.append("values", JSON.stringify(values));
    if (file) fd.append("file", file);
    const res = await fetch(`/api/student/assignments/${assignmentId}/submit`, { method: "POST", body: fd });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setStatus("");
      return setErr(j.error || "Xato");
    }
    setStatus("muvaffaqiyatli yuborildi");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 max-w-2xl">
      <h2 className="font-semibold">Topshiriq formasi</h2>
      {schema.length === 0 && <p className="text-sm text-gray-500">Forma yoʻq. Faqat fayl yuklang.</p>}
      {schema.map((f) => (
        <div key={f.key}>
          <label className="label">{f.label}{f.required && " *"}</label>
          {f.type === "textarea" ? (
            <textarea className="input" rows={4} value={values[f.key] || ""} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} required={f.required} />
          ) : (
            <input className="input" type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} value={values[f.key] || ""} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} required={f.required} />
          )}
        </div>
      ))}
      <div>
        <label className="label">Fayl yuklash (ixtiyoriy — PDF, DOCX, XLSX)</label>
        <input type="file" accept=".pdf,.docx,.xlsx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
      </div>
      {err && <div className="text-sm text-red-600">{err}</div>}
      {status && <div className="text-sm text-gray-600">{status}</div>}
      <button className="btn btn-primary">Topshirish</button>
    </form>
  );
}
