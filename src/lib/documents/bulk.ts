import JSZip from "jszip";
import path from "path";
import { prisma } from "../db";
import { readFile, saveFile } from "../storage";
import { renderDocxTemplate } from "./docx";
import { renderXlsxTemplate } from "./xlsx";
import { extractTextFromDocx } from "./docx";
import { extractTextFromXlsx } from "./xlsx";

export type BulkStatus = "MATCHED" | "FIXED" | "ERROR";

export type BulkResult = {
  filename: string;
  studentName: string;
  status: BulkStatus;
  generatedPath?: string;
  errors: string[];
  missingFields: string[];
  matchedFields: string[];
  extractedValues?: Record<string, any>;
};

/**
 * Process a ZIP of student files against one template.
 * Each entry name is used as the student identifier (e.g. "Aziza_Karimova.docx").
 *
 * For every file we:
 *   1) try to extract key fields from the file text
 *   2) classify as MATCHED (all required fields present in the file as-is),
 *      FIXED (some fields missing but we re-render the template with what we have),
 *      or ERROR (unreadable / unsupported)
 *   3) always produce a rendered template output (filled with extracted values; missing fields blank)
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
    let matched = 0;
    let fixed = 0;
    let err = 0;

    const entries = Object.values(zip.files).filter((f) => !f.dir);
    for (const entry of entries) {
      const base = path.basename(entry.name);
      if (base.startsWith(".") || entry.name.includes("__MACOSX")) continue;

      const studentName = base.replace(/\.(docx|xlsx|pdf|txt)$/i, "").replace(/[_-]+/g, " ").trim();
      const ext = path.extname(base).toLowerCase().replace(".", "");
      const errors: string[] = [];
      const matchedFields: string[] = [];
      const missingFields: string[] = [];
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

        // Extract key:value / label:value from the text
        if (text) {
          for (const f of templateFields) {
            if (f.key === "student_name") {
              matchedFields.push(f.key);
              continue;
            }
            const patterns = [
              new RegExp(`${escapeReg(f.key)}\\s*[:=]\\s*(.+)`, "i"),
              new RegExp(`${escapeReg(f.label)}\\s*[:=]\\s*(.+)`, "i"),
            ];
            let found = false;
            for (const re of patterns) {
              const m = text.match(re);
              if (m) {
                values[f.key] = m[1].split(/\r?\n/)[0].trim();
                matchedFields.push(f.key);
                found = true;
                break;
              }
            }
            if (!found && f.required) missingFields.push(f.label || f.key);
          }
        } else if (!errors.length) {
          errors.push("Fayldan matn ajratib boʻlmadi");
        }

        // Decide status BEFORE rendering so UI shows the real classification
        let status: BulkStatus;
        if (errors.length > 0 && matchedFields.length <= 1) {
          // only student_name matched or nothing at all
          status = "ERROR";
        } else if (missingFields.length === 0) {
          status = "MATCHED";
        } else {
          status = "FIXED";
        }

        // Always render the template so there's a canonical output
        // (MATCHED → confirms the file; FIXED → the "corrected" version applied to the template)
        let generatedPath: string | undefined;
        try {
          let outBuf: Buffer;
          if (template.format === "docx") outBuf = renderDocxTemplate(templateBuf, values);
          else if (template.format === "xlsx") outBuf = await renderXlsxTemplate(templateBuf, values);
          else throw new Error(`Shablon formati qoʻllab-quvvatlanmaydi: ${template.format}`);

          const outName = `${studentName.replace(/\s+/g, "_")}.${template.format}`;
          generatedPath = await saveFile(`bulk/${jobId}`, outName, outBuf);
        } catch (renderErr: any) {
          errors.push(`Shablonga qoʻyishda xatolik: ${renderErr?.message || String(renderErr)}`);
          status = "ERROR";
        }

        if (status === "MATCHED") matched++;
        else if (status === "FIXED") fixed++;
        else err++;

        results.push({
          filename: base,
          studentName,
          status,
          generatedPath,
          errors,
          missingFields,
          matchedFields,
          extractedValues: values,
        });
      } catch (e: any) {
        err++;
        results.push({
          filename: base,
          studentName,
          status: "ERROR",
          errors: [e?.message || String(e)],
          missingFields: [],
          matchedFields: [],
          extractedValues: values,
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
        results: JSON.stringify([{ filename: "-", studentName: "-", status: "ERROR", errors: [e?.message || String(e)], missingFields: [], matchedFields: [] }]),
      },
    });
    throw e;
  }
}

function escapeReg(s: string) {
  return (s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
