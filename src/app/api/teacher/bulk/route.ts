import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { saveFile } from "@/lib/storage";
import { processBulkJob } from "@/lib/documents/bulk";
import JSZip from "jszip";
import path from "path";

const MAX_TOTAL = 100 * 1024 * 1024;
const ALLOWED_INNER = [".docx", ".xlsx", ".txt", ".pdf"];

export async function POST(req: Request) {
  const user = await requireRole(["TEACHER", "ADMIN"]);
  const form = await req.formData();
  const title = String(form.get("title") || "Yangi partiyali tekshiruv");
  const templateId = String(form.get("templateId") || "");

  if (!templateId) return NextResponse.json({ error: "Shablon tanlanmagan" }, { status: 400 });

  const tpl = await prisma.template.findUnique({ where: { id: templateId } });
  if (!tpl || tpl.ownerId !== user.id) return NextResponse.json({ error: "Shablon topilmadi" }, { status: 404 });

  // Collect all uploaded files from the `files` field (multi) or legacy `zip` field (single).
  const uploads: File[] = [];
  for (const v of form.getAll("files")) if (v instanceof File && v.size > 0) uploads.push(v);
  const legacyZip = form.get("zip");
  if (legacyZip instanceof File && legacyZip.size > 0) uploads.push(legacyZip);

  if (uploads.length === 0) return NextResponse.json({ error: "Fayl tanlanmagan" }, { status: 400 });

  const totalSize = uploads.reduce((s, f) => s + f.size, 0);
  if (totalSize > MAX_TOTAL) return NextResponse.json({ error: "Jami hajm 100MB dan oshmasligi kerak" }, { status: 413 });

  // If exactly one .zip was uploaded, use it directly.
  // Otherwise, pack all uploads into a ZIP so processBulkJob can consume them uniformly.
  let zipPath: string;
  let zipName: string;

  if (uploads.length === 1 && uploads[0].name.toLowerCase().endsWith(".zip")) {
    const buf = Buffer.from(await uploads[0].arrayBuffer());
    zipName = uploads[0].name;
    zipPath = await saveFile("bulk-zips", zipName, buf);
  } else {
    // Validate each inner file's extension (and unpack a .zip among them if present).
    const zip = new JSZip();
    const seen = new Set<string>();
    for (const f of uploads) {
      const lower = f.name.toLowerCase();
      if (lower.endsWith(".zip")) {
        // Merge entries from an inner zip
        const inner = await JSZip.loadAsync(Buffer.from(await f.arrayBuffer()));
        for (const entry of Object.values(inner.files)) {
          if (entry.dir) continue;
          const base = path.basename(entry.name);
          if (base.startsWith(".") || entry.name.includes("__MACOSX")) continue;
          const ext = path.extname(base).toLowerCase();
          if (!ALLOWED_INNER.includes(ext)) continue;
          const unique = uniqueName(base, seen);
          zip.file(unique, await entry.async("nodebuffer"));
        }
        continue;
      }
      const ext = path.extname(f.name).toLowerCase();
      if (!ALLOWED_INNER.includes(ext)) {
        return NextResponse.json({ error: `Format qoʻllab-quvvatlanmaydi: ${f.name}. Faqat .docx, .xlsx, .txt, .pdf yoki .zip` }, { status: 400 });
      }
      const unique = uniqueName(f.name, seen);
      zip.file(unique, Buffer.from(await f.arrayBuffer()));
    }
    const packed = await zip.generateAsync({ type: "nodebuffer" });
    zipName = `bulk_${Date.now()}.zip`;
    zipPath = await saveFile("bulk-zips", zipName, packed);
  }

  const job = await prisma.bulkJob.create({
    data: { teacherId: user.id, templateId, title, zipPath, status: "PENDING" },
  });

  processBulkJob(job.id).catch(() => {});

  return NextResponse.json({ id: job.id });
}

function uniqueName(name: string, seen: Set<string>) {
  if (!seen.has(name)) { seen.add(name); return name; }
  const ext = path.extname(name);
  const base = name.slice(0, -ext.length || undefined);
  let i = 2;
  while (seen.has(`${base}_${i}${ext}`)) i++;
  const n = `${base}_${i}${ext}`;
  seen.add(n);
  return n;
}
