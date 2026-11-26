import JSZip from "jszip";
import path from "path";
import { prisma } from "../db";
import { readFile, saveFile } from "../storage";
import { reformatUploadedFile, type StyleSummary } from "./reformat";

export type BulkStatus = "MATCHED" | "FIXED" | "ERROR";

export type BulkResult = {
  filename: string;
  studentName: string;
  status: BulkStatus;
  generatedPath?: string;
  /** Formatting corrections applied to the student's document. */
  appliedFixes: string[];
  /** Hard errors (unreadable file, wrong format, etc). */
  errors: string[];
  /** The template's formatting rules (for display). */
  rules?: StyleSummary;
  /** The student's original formatting (for display). */
  before?: StyleSummary;
};

/**
 * Process a batch of student files against one template.
 *
 * For every file we:
 *   1) resolve the input (a .docx directly, or the .docx found inside a .zip);
 *      .pdf and other formats are reported as ERROR with a clear reason.
 *   2) keep the STUDENT's content and apply the TEMPLATE's style rules
 *      (font, size, line spacing, margins, indent, headings, page numbering).
 *   3) classify: MATCHED (already conformed to the template → no fixes needed),
 *      FIXED (we corrected the formatting), or ERROR (could not process).
 *   4) write the corrected .docx so the teacher can download each student's
 *      OWN document, re-formatted — never the template itself.
 */
export async function processBulkJob(jobId: string) {
  const job = await prisma.bulkJob.findUnique({ where: { id: jobId } });
  if (!job) throw new Error("Job not found");

  await prisma.bulkJob.update({ where: { id: jobId }, data: { status: "PROCESSING" } });

  try {
    const template = await prisma.template.findUnique({ where: { id: job.templateId } });
    if (!template) throw new Error("Shablon topilmadi");
    if (template.format !== "docx") {
      throw new Error("Hujjat toʻgʻrilash faqat .docx shablonlar uchun ishlaydi. Iltimos .docx shablon tanlang.");
    }
    const templateBuf = await readFile(template.storagePath);

    const zipBuf = await readFile(job.zipPath);
    const zip = await JSZip.loadAsync(zipBuf);

    const results: BulkResult[] = [];
    let matched = 0;
    let fixed = 0;
    let err = 0;

    const entries = Object.values(zip.files).filter((f) => !f.dir);
    for (const entry of entries) {
      const base = path.basename(entry.name);
      if (base.startsWith(".") || entry.name.includes("__MACOSX")) continue;

      const studentName = base.replace(/\.(docx|xlsx|pdf|txt|zip)$/i, "").replace(/[_-]+/g, " ").trim();

      try {
        const buf = Buffer.from(await entry.async("nodebuffer"));
        const outcome = await reformatUploadedFile({ buffer: buf, filename: base }, templateBuf);

        if (outcome.kind !== "ok") {
          err++;
          results.push({
            filename: base,
            studentName,
            status: "ERROR",
            appliedFixes: [],
            errors: [outcome.message],
          });
          continue;
        }

        const { result } = outcome;
        const outName = `${studentName.replace(/\s+/g, "_") || "talaba"}.docx`;
        const generatedPath = await saveFile(`bulk/${jobId}`, outName, result.buffer);

        const status: BulkStatus = result.conforms ? "MATCHED" : "FIXED";
        if (status === "MATCHED") matched++;
        else fixed++;

        results.push({
          filename: base,
          studentName,
          status,
          generatedPath,
          appliedFixes: result.appliedFixes,
          errors: [],
          rules: result.rules,
          before: result.before,
        });
      } catch (e: any) {
        err++;
        results.push({
          filename: base,
          studentName,
          status: "ERROR",
          appliedFixes: [],
          errors: [e?.message || String(e)],
        });
      }
    }

    await prisma.bulkJob.update({
      where: { id: jobId },
      data: {
        status: "DONE",
        totalFiles: results.length,
        okCount: matched + fixed,
        errorCount: err,
        results: JSON.stringify(results),
      },
    });
  } catch (e: any) {
    await prisma.bulkJob.update({
      where: { id: jobId },
      data: {
        status: "FAILED",
        results: JSON.stringify([
          { filename: "-", studentName: "-", status: "ERROR", appliedFixes: [], errors: [e?.message || String(e)] },
        ]),
      },
    });
    throw e;
  }
}
