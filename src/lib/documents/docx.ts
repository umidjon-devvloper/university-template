import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import mammoth from "mammoth";

export type TemplateField = { key: string; label: string; type?: string; required?: boolean };

/**
 * Render a DOCX template by substituting {{placeholders}} with provided values.
 * Preserves original formatting since we operate on the real .docx file.
 */
export function renderDocxTemplate(templateBuffer: Buffer, values: Record<string, any>): Buffer {
  const zip = new PizZip(templateBuffer);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: "{{", end: "}}" },
    nullGetter: () => "",
  });
  doc.render(values);
  const out = doc.getZip().generate({ type: "nodebuffer", compression: "DEFLATE" });
  return out;
}

/** Auto-detect {{placeholders}} in a .docx by extracting raw text and scanning for the pattern. */
export async function detectDocxPlaceholders(templateBuffer: Buffer): Promise<string[]> {
  const { value } = await mammoth.extractRawText({ buffer: templateBuffer });
  const found = new Set<string>();
  const re = /\{\{\s*([a-zA-Z0-9_\.]+)\s*\}\}/g;
  let m;
  while ((m = re.exec(value)) != null) found.add(m[1]);
  return [...found];
}

/** Extract plain text from a submitted .docx so AI/mapping can read it. */
export async function extractTextFromDocx(buffer: Buffer): Promise<string> {
  const { value } = await mammoth.extractRawText({ buffer });
  return value;
}
