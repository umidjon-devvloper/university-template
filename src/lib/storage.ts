import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

const STORAGE_DIR = process.env.STORAGE_DIR || path.join(process.cwd(), "storage");

export async function ensureDir(sub: string) {
  const dir = path.join(STORAGE_DIR, sub);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function saveFile(sub: string, filename: string, data: Buffer): Promise<string> {
  const safeBase = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_");
  const unique = `${Date.now()}_${crypto.randomBytes(6).toString("hex")}_${safeBase}`;
  const dir = await ensureDir(sub);
  const abs = path.join(dir, unique);
  await fs.writeFile(abs, data);
  // store relative-ish path
  return path.join(sub, unique);
}

export async function readFile(storedPath: string): Promise<Buffer> {
  const abs = path.join(STORAGE_DIR, storedPath);
  const normalized = path.normalize(abs);
  if (!normalized.startsWith(path.normalize(STORAGE_DIR))) throw new Error("Path traversal blocked");
  return fs.readFile(normalized);
}

export function storageAbsPath(storedPath: string) {
  const abs = path.join(STORAGE_DIR, storedPath);
  const normalized = path.normalize(abs);
  if (!normalized.startsWith(path.normalize(STORAGE_DIR))) throw new Error("Path traversal blocked");
  return normalized;
}
