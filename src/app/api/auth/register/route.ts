import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";

const schema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(["STUDENT", "TEACHER"]),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Noto'g'ri ma'lumotlar" }, { status: 400 });
  const { email, fullName, password, role } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return NextResponse.json({ error: "Email band" }, { status: 409 });
  const passwordHash = await hashPassword(password);
  await prisma.user.create({ data: { email, fullName, passwordHash, role } });
  return NextResponse.json({ ok: true });
}
