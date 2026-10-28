import path from "path";
import { prisma } from "../db";
import { readFile, saveFile } from "../storage";
import { renderDocxTemplate } from "./docx";
import { renderXlsxTemplate } from "./xlsx";

/**
 * Generate the output document for a submission by rendering the assignment's template
 * with the submitted form values. Updates the submission's status and paths.
 */
export async function generateSubmissionDocument(submissionId: string) {
  const sub = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: { assignment: { include: { template: true } }, student: true },
  });
  if (!sub) throw new Error("Submission not found");
  const tpl = sub.assignment.template;
  if (!tpl) {
    await prisma.submission.update({ where: { id: submissionId }, data: { status: "READY" } });
    return;
  }

  try {
    await prisma.submission.update({ where: { id: submissionId }, data: { status: "PROCESSING", errorMessage: null } });

    const templateBuf = await readFile(tpl.storagePath);
    const values: Record<string, any> = JSON.parse(sub.formData || "{}");

    // Inject known contextual values
    values.student_name = values.student_name || sub.student.fullName;
    values.assignment_title = values.assignment_title || sub.assignment.title;
    values.assignment_date = values.assignment_date || new Date().toISOString().slice(0, 10);

    let outBuf: Buffer;
    let outExt = tpl.format;
    if (tpl.format === "docx") {
      outBuf = renderDocxTemplate(templateBuf, values);
    } else if (tpl.format === "xlsx") {
      outBuf = await renderXlsxTemplate(templateBuf, values);
    } else {
      throw new Error(`Format qoʻllab-quvvatlanmaydi: ${tpl.format}`);
    }

    const base = `${sub.student.fullName.replace(/\s+/g, "_")}_${sub.assignment.title.replace(/\s+/g, "_")}.${outExt}`;
    const outPath = await saveFile("generated", base, outBuf);
    await prisma.submission.update({
      where: { id: submissionId },
      data: { status: "READY", generatedFilePath: outPath, errorMessage: null },
    });
  } catch (e: any) {
    await prisma.submission.update({
      where: { id: submissionId },
      data: { status: "FAILED", errorMessage: e?.message || String(e) },
    });
    throw e;
  }
}
