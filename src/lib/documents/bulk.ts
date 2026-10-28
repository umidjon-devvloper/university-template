import JSZip from "jszip";
import path from "path";
import { prisma } from "../db";
import { readFile, saveFile } from "../storage";
import { renderDocxTemplate } from "./docx";
import { renderXlsxTemplate } from "./xlsx";
import { extractTextFromDocx } from "./docx";
import { extractTextFromXlsx } from "./xlsx";

export type BulkResult = {
  filename: string;
  studentName: string;
  status: "OK" | "ERROR";
  generatedPath?: string;
  errors: string[];
  extractedValues?: Record<string, any>;
};

/**
 * Process a ZIP of student files against one template.
 * Each entry name is used as the student identifier (e.g. "Aziza_Karimova.docx").
 */
export async function processBulkJob(jobId: string) {
  const job = await prisma.bulkJob.findUnique({ where: { id: jobId } });
  if (!job) throw new Error("Job not found");

  await prisma.bulkJob.update({ where: { id: jobId }, data: { status: "PROCESSING" } });

  try {
    const template = await prisma.template.findUnique({ where: { id: job.templateId } });
    if (!template) throw new Error("Shablon topilmadi");
    const templateBuf = await readFile(template.storagePath);
    const templateFields = JSON.parse(template.fields || "[]") as Array<{ key: string; label: string; required?: boolean }>;

    const zipBuf = await readFile(job.zipPath);
    const zip = await JSZip.loadAsync(zipBuf);

    const results: BulkResult[] = [];
    let ok = 0;
    let err = 0;

    const entries = Object.values(zip.files).filter((f) => !f.dir);
    for (const entry of entries) {
      const base = path.basename(entry.name);
      // Skip macOS metadata
      if (base.startsWith(".") || entry.name.includes("__MACOSX")) continue;

      const studentName = base.replace(/\.(docx|xlsx|pdf|txt)$/i, "").replace(/[_-]+/g, " ").trim();
      const ext = path.extname(base).toLowerCase().replace(".", "");
      const errors: string[] = [];
      let values: Record<string, any> = { student_name: studentName };

      try {
        const buf = Buffer.from(await entry.async("nodebuffer"));
        let text = "";
        if (ext === "docx") text = await extractTextFromDocx(buf);
        else if (ext === "xlsx") text = await extractTextFromXlsx(buf);
        else if (ext === "txt") text = buf.toString("utf-8");
        else {
          errors.push(`Format qoʻllab-quvvatlanmaydi: ${ext}`);
        }

        // Simple key-value extraction: look for "key: value" and "{{key}}=value" patterns in the text
        if (text) {
          for (const f of templateFields) {
            if (f.key === "student_name") continue;
            const patterns = [
              new RegExp(`${f.key}\\s*[:=]\\s*(.+)`, "i"),
              new RegExp(`${f.label}\\s*[:=]\\s*(.+)`, "i"),
            ];
            for (const re of patterns) {
              const m = text.match(re);
              if (m) {
                values[f.key] = m[1].split(/\r?\n/)[0].trim();
                break;
              }
            }
          }
        }

        // Validate required fields
        for (const f of templateFields) {
          if (f.required && (values[f.key] === undefined || values[f.key] === "" || values[f.key] === null)) {
            errors.push(`Majburiy maydon toʻldirilmagan: ${f.label || f.key}`);
          }
        }

        // Render the template
        let outBuf: Buffer;
        if (template.format === "docx") outBuf = renderDocxTemplate(templateBuf, values);
        else if (template.format === "xlsx") outBuf = await renderXlsxTemplate(templateBuf, values);
        else throw new Error(`Shablon formati qoʻllab-quvvatlanmaydi: ${template.format}`);

        const outName = `${studentName.replace(/\s+/g, "_")}.${template.format}`;
        const generatedPath = await saveFile(`bulk/${jobId}`, outName, outBuf);

        if (errors.length === 0) ok++;
        else err++;

        results.push({
          filename: base,
          studentName,
          status: errors.length === 0 ? "OK" : "ERROR",
          generatedPath,
          errors,
          extractedValues: values,
        });
      } catch (e: any) {
        err++;
        results.push({
          filename: base,
          studentName,
          status: "ERROR",
          errors: [e?.message || String(e)],
          extractedValues: values,
        });
      }
    }

    await prisma.bulkJob.update({
      where: { id: jobId },
      data: { status: "DONE", totalFiles: results.length, okCount: ok, errorCount: err, results: JSON.stringify(results) },
    });
  } catch (e: any) {
    await prisma.bulkJob.update({
      where: { id: jobId },
      data: { status: "FAILED", results: JSON.stringify([{ filename: "-", studentName: "-", status: "ERROR", errors: [e?.message || String(e)] }]) },
    });
    throw e;
  }
}
