"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    setLoading(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setErr(j.error || "Kirish amalga oshmadi");
      return;
    }
    const j = await res.json();
    router.push(j.redirectTo || "/");
    router.refresh();
  }

  return (
    <main className="max-w-md mx-auto px-6 py-16">
      <h1 className="text-2xl font-bold">Tizimga kirish</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label className="label">Email</label>
          <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} required type="email" />
        </div>
        <div>
          <label className="label">Parol</label>
          <input className="input" value={password} onChange={(e) => setPassword(e.target.value)} required type="password" />
        </div>
        {err && <div className="text-sm text-red-600">{err}</div>}
        <button className="btn btn-primary w-full" disabled={loading}>{loading ? "..." : "Kirish"}</button>
        <p className="text-sm text-gray-600">
          Demo akkauntlar: <code>admin@demo.uz</code> / <code>teacher@demo.uz</code> / <code>student@demo.uz</code> — parol: <code>demo1234</code>
        </p>
      </form>
    </main>
  );
}
