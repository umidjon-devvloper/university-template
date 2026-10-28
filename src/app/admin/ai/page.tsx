import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell, PageHeader, StatusBadge } from "@/components/Shell";
import { adminNav } from "@/lib/nav";
import { healthCheckAll } from "@/lib/ai/router";
import { CheckCircle2, XCircle, Settings } from "lucide-react";

export default async function AIAdmin() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") redirect("/login");

  const health = await healthCheckAll();
  const recent = await prisma.aIUsage.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
  const totals = await prisma.aIUsage.groupBy({
    by: ["provider"],
    _count: { _all: true },
    _sum: { inputTokens: true, outputTokens: true },
  });

  return (
    <Shell user={user} nav={adminNav}>
      <PageHeader
        title="AI provayderlari"
        subtitle={`Asosiy: ${process.env.AI_PRIMARY_PROVIDER || "anthropic"} · Fallback: ${process.env.AI_FALLBACK_ENABLED || "true"} · Tartib: ${process.env.AI_PROVIDER_ORDER || "anthropic,openai"}`}
      />

      <div className="grid md:grid-cols-2 gap-4">
        {Object.entries(health).map(([name, h]: any) => {
          const ok = h.ok;
          return (
            <div key={name} className="card card-hover">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-semibold capitalize text-lg">{name}</h2>
                  <div className="text-sm text-gray-500 mt-1">Model: <code className="text-brand-700">{h.model}</code></div>
                </div>
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${ok ? "bg-green-50 text-green-600" : h.configured ? "bg-red-50 text-red-600" : "bg-gray-50 text-gray-400"}`}>
                  {ok ? <CheckCircle2 className="w-5 h-5" /> : h.configured ? <XCircle className="w-5 h-5" /> : <Settings className="w-5 h-5" />}
                </div>
              </div>
              <div className="mt-4">
                <span className={`badge ${ok ? "badge-green" : h.configured ? "badge-red" : "badge-gray"}`}>
                  {ok ? "Ishlayapti" : h.configured ? "Xato" : "Sozlanmagan"}
                </span>
              </div>
              {h.error && <div className="text-xs text-red-600 mt-2 break-all">{h.error}</div>}
            </div>
          );
        })}
      </div>

      <h2 className="mt-10 mb-3 font-semibold text-gray-900">Umumiy statistika</h2>
      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="table-header">
            <tr>
              <th className="px-4 py-3 text-left">Provayder</th>
              <th className="px-4 py-3 text-left">Soʻrovlar</th>
              <th className="px-4 py-3 text-left">Input tokens</th>
              <th className="px-4 py-3 text-left">Output tokens</th>
            </tr>
          </thead>
          <tbody>
            {totals.map((t) => (
              <tr key={t.provider} className="table-row">
                <td className="px-4 py-3 capitalize font-medium">{t.provider}</td>
                <td className="px-4 py-3">{t._count._all}</td>
                <td className="px-4 py-3">{t._sum.inputTokens ?? 0}</td>
                <td className="px-4 py-3">{t._sum.outputTokens ?? 0}</td>
              </tr>
            ))}
            {totals.length === 0 && <tr><td className="px-4 py-6 text-center text-gray-500" colSpan={4}>Hali AI soʻrovlari yoʻq</td></tr>}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 mb-3 font-semibold text-gray-900">Oxirgi 20 soʻrov</h2>
      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="table-header">
            <tr>
              <th className="px-3 py-3 text-left">Vaqt</th>
              <th className="px-3 py-3 text-left">Provayder</th>
              <th className="px-3 py-3 text-left">Vazifa</th>
              <th className="px-3 py-3 text-left">Status</th>
              <th className="px-3 py-3 text-left">Fallback</th>
              <th className="px-3 py-3 text-left">Xato</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((r) => (
              <tr key={r.id} className="table-row">
                <td className="px-3 py-2.5 text-gray-500 font-mono text-xs">{r.createdAt.toISOString().replace("T", " ").slice(0, 19)}</td>
                <td className="px-3 py-2.5 capitalize">{r.provider}</td>
                <td className="px-3 py-2.5 text-gray-600">{r.taskType}</td>
                <td className="px-3 py-2.5"><StatusBadge status={r.success ? "OK" : "ERROR"} /></td>
                <td className="px-3 py-2.5">{r.fellBack ? <span className="badge badge-amber">ha</span> : <span className="text-gray-300">—</span>}</td>
                <td className="px-3 py-2.5 text-red-600 text-xs">{r.errorType || ""}</td>
              </tr>
            ))}
            {recent.length === 0 && <tr><td className="px-3 py-6 text-center text-gray-500" colSpan={6}>Soʻrovlar yoʻq</td></tr>}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
