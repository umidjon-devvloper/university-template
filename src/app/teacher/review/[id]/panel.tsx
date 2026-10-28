"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReviewPanel({ submissionId }: { submissionId: string }) {
  const [grade, setGrade] = useState<string>("");
  const [comment, setComment] = useState("");
  const [action, setAction] = useState("ACCEPT");
  const [status, setStatus] = useState("");
  const router = useRouter();

  async function save() {
    setStatus("saqlanmoqda...");
    const res = await fetch(`/api/teacher/submissions/${submissionId}/review`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ grade: grade ? Number(grade) : null, comment, action }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      return setStatus(j.error || "xato");
    }
    setStatus("saqlandi");
    router.refresh();
  }

  return (
    <div className="card mt-6">
      <h3 className="font-semibold">Baholash va izoh</h3>
      <div className="grid md:grid-cols-3 gap-3 mt-4">
        <div><label className="label">Baho (0–100)</label><input className="input" type="number" min={0} max={100} value={grade} onChange={(e) => setGrade(e.target.value)} /></div>
        <div className="md:col-span-2">
          <label className="label">Harakat</label>
          <select className="input" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="ACCEPT">Qabul qilish (GRADED)</option>
            <option value="RETURN">Qayta ishlashga yuborish (RETURNED)</option>
            <option value="REJECT">Rad etish (FAILED)</option>
          </select>
        </div>
      </div>
      <div className="mt-3"><label className="label">Izoh</label><textarea className="input" value={comment} onChange={(e) => setComment(e.target.value)} rows={4} /></div>
      <div className="mt-4 flex gap-3 items-center">
        <button className="btn btn-primary" onClick={save}>Saqlash</button>
        {status && <span className="text-sm text-gray-600">{status}</span>}
      </div>
    </div>
  );
}
