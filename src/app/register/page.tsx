"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("STUDENT");
  const [err, setErr] = useState("");
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fullName, email, password, role }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setErr(j.error || "Roʻyxatdan oʻtish amalga oshmadi");
      return;
    }
    router.push("/login");
  }

  return (
    <main className="max-w-md mx-auto px-6 py-16">
      <h1 className="text-2xl font-bold">Roʻyxatdan oʻtish</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div><label className="label">Ism-familiya</label><input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
        <div><label className="label">Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div><label className="label">Parol</label><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} /></div>
        <div>
          <label className="label">Rol</label>
          <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="STUDENT">Talaba</option>
            <option value="TEACHER">Oʻqituvchi</option>
          </select>
        </div>
        {err && <div className="text-sm text-red-600">{err}</div>}
        <button className="btn btn-primary w-full">Roʻyxatdan oʻtish</button>
      </form>
    </main>
  );
}
