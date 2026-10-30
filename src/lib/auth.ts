import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { prisma } from "./db";

const SECRET = process.env.JWT_SECRET || "dev-secret-change-me";
const COOKIE = "ut_session";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: "ADMIN" | "TEACHER" | "STUDENT";
};

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export function signSession(u: SessionUser) {
  return jwt.sign(u, SECRET, { expiresIn: "7d" });
}

export function verifyToken(token: string): SessionUser | null {
  try {
    const decoded = jwt.verify(token, SECRET) as any;
    return { id: decoded.id, email: decoded.email, fullName: decoded.fullName, role: decoded.role };
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: SessionUser) {
  const token = signSession(user);
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const c = store.get(COOKIE);
  if (!c) return null;
  const u = verifyToken(c.value);
  if (!u) return null;
  // confirm user still exists
  const dbUser = await prisma.user.findUnique({ where: { id: u.id } });
  if (!dbUser) return null;
  return { id: dbUser.id, email: dbUser.email, fullName: dbUser.fullName, role: dbUser.role as any };
}

export async function requireRole(roles: Array<SessionUser["role"]>) {
  const u = await getSessionUser();
  if (!u || !roles.includes(u.role)) {
    const err: any = new Error("Unauthorized");
    err.status = 401;
    throw err;
  }
  return u;
}
