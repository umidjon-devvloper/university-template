import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Shell, PageHeader } from "@/components/Shell";
import { adminNav } from "@/lib/nav";

const roleBadge: Record<string, string> = {
  ADMIN: "badge-purple",
  TEACHER: "badge-brand",
  STUDENT: "badge-blue",
};

export default async function UsersPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") redirect("/login");
  const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <Shell user={user} nav={adminNav}>
      <PageHeader title="Foydalanuvchilar" subtitle={`${users.length} ta akkaunt roʻyxatdan oʻtgan`} />
      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="table-header">
            <tr>
              <th className="px-4 py-3 text-left">Ism-familiya</th>
              <th className="px-4 py-3 text-left">Email</th>
              <th className="px-4 py-3 text-left">Rol</th>
              <th className="px-4 py-3 text-left">Yaratilgan</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const initials = u.fullName.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
              return (
                <tr key={u.id} className="table-row">
                  <td className="px-4 py-3.5 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-100 to-brand-200 text-brand-700 flex items-center justify-center text-xs font-semibold">
                      {initials}
                    </div>
                    <span className="font-medium">{u.fullName}</span>
                  </td>
                  <td className="px-4 py-3.5 text-gray-600">{u.email}</td>
                  <td className="px-4 py-3.5"><span className={`badge ${roleBadge[u.role] || "badge-gray"}`}>{u.role}</span></td>
                  <td className="px-4 py-3.5 text-gray-500">{u.createdAt.toISOString().slice(0, 10)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
