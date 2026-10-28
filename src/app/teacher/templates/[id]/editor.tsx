"use client";
import { useState } from "react";

type Field = { key: string; label: string; type: string; required: boolean };

export function TemplateFieldsEditor({ templateId, initialFields }: { templateId: string; initialFields: Field[] }) {
  const [fields, setFields] = useState<Field[]>(initialFields);
  const [status, setStatus] = useState("");

  function update(i: number, patch: Partial<Field>) {
    setFields((f) => f.map((x, j) => (i === j ? { ...x, ...patch } : x)));
  }
  function addField() {
    setFields((f) => [...f, { key: `field_${f.length + 1}`, label: "Yangi maydon", type: "text", required: false }]);
  }
  function remove(i: number) {
    setFields((f) => f.filter((_, j) => j !== i));
  }

  async function save() {
    setStatus("saqlanmoqda...");
    const res = await fetch(`/api/teacher/templates/${templateId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fields }),
    });
    setStatus(res.ok ? "saqlandi" : "xato");
  }

  return (
    <div className="mt-6">
      <h2 className="font-semibold">Shablon maydonlari</h2>
      <p className="text-sm text-gray-600 mt-1">
        Fayldagi {"{{"}key{"}}"} belgilari avtomatik qidirildi. Yorliq va turini sozlang.
      </p>
      <div className="card mt-4 p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50"><tr><th className="px-3 py-2 text-left">Kalit</th><th className="px-3 py-2 text-left">Yorliq</th><th className="px-3 py-2 text-left">Tur</th><th className="px-3 py-2 text-left">Majburiy</th><th></th></tr></thead>
          <tbody>
            {fields.map((f, i) => (
              <tr key={i} className="border-t">
                <td className="px-3 py-2"><input className="input" value={f.key} onChange={(e) => update(i, { key: e.target.value })} /></td>
                <td className="px-3 py-2"><input className="input" value={f.label} onChange={(e) => update(i, { label: e.target.value })} /></td>
                <td className="px-3 py-2">
                  <select className="input" value={f.type} onChange={(e) => update(i, { type: e.target.value })}>
                    <option value="text">Qisqa matn</option>
                    <option value="textarea">Uzun matn</option>
                    <option value="number">Raqam</option>
                    <option value="date">Sana</option>
                  </select>
                </td>
                <td className="px-3 py-2"><input type="checkbox" checked={f.required} onChange={(e) => update(i, { required: e.target.checked })} /></td>
                <td className="px-3 py-2 text-right"><button onClick={() => remove(i)} className="text-red-600 text-sm">O'chirish</button></td>
              </tr>
            ))}
            {fields.length === 0 && <tr><td className="px-3 py-4 text-gray-500" colSpan={5}>Maydon yoʻq — qoʻshing yoki shablon ichidagi {"{{"}placeholder{"}}"} belgilarini tekshiring.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex gap-3 mt-4 items-center">
        <button className="btn btn-secondary" onClick={addField}>Maydon qoʻshish</button>
        <button className="btn btn-primary" onClick={save}>Saqlash</button>
        {status && <span className="text-sm text-gray-600">{status}</span>}
      </div>
    </div>
  );
}
