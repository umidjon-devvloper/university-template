import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword, setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const { email, password } = await req.json();
  if (!email || !password) return NextResponse.json({ error: "Email va parol kerak" }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return NextResponse.json({ error: "Noto'g'ri email yoki parol" }, { status: 401 });
  }
  await setSessionCookie({ id: user.id, email: user.email, fullName: user.fullName, role: user.role as any });
  const redirectTo = user.role === "ADMIN" ? "/admin" : user.role === "TEACHER" ? "/teacher" : "/student";
  return NextResponse.json({ ok: true, redirectTo });
}
