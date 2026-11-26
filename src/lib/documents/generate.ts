import { prisma } from "../db";
import { readFile, saveFile } from "../storage";
import { renderDocxTemplate } from "./docx";
import { renderXlsxTemplate } from "./xlsx";
import { reformatUploadedFile } from "./reformat";

/**
 * Produce the output document for a submission.
 *
 * Primary path — the student uploaded their OWN document: we keep their content
 * and apply the template's formatting rules (font, size, spacing, margins,
 * indent, headings, page numbering). The output is the student's corrected file,
 * NOT the template.
 *
 * Fallback path — no file was uploaded (the assignment only collects form
 * fields): we fill the template's {{placeholders}} with the submitted values.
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

    // -------- Primary: reformat the student's uploaded document --------
    if (sub.uploadedFilePath && tpl.format === "docx") {
      const uploadedBuf = await readFile(sub.uploadedFilePath);
      const filename = sub.uploadedFilePath.split("/").pop() || "fayl.docx";
      const outcome = await reformatUploadedFile({ buffer: uploadedBuf, filename }, templateBuf);

      if (outcome.kind === "ok") {
        const base = `${sub.student.fullName.replace(/\s+/g, "_")}_${sub.assignment.title.replace(/\s+/g, "_")}.docx`;
        const outPath = await saveFile("generated", base, outcome.result.buffer);
        await prisma.submission.update({
          where: { id: submissionId },
          data: { status: "READY", generatedFilePath: outPath, errorMessage: null },
        });
        return;
      }

      // PDF / unsupported / error — surface a clear message to the student.
      await prisma.submission.update({
        where: { id: submissionId },
        data: { status: "FAILED", errorMessage: outcome.message },
      });
      return;
    }

    // -------- Fallback: fill the template with submitted form values --------
    const values: Record<string, any> = JSON.parse(sub.formData || "{}");
    values.student_name = values.student_name || sub.student.fullName;
    values.assignment_title = values.assignment_title || sub.assignment.title;
    values.assignment_date = values.assignment_date || new Date().toISOString().slice(0, 10);

    let outBuf: Buffer;
    const outExt = tpl.format;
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
