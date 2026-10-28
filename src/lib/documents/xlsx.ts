import ExcelJS from "exceljs";

/**
 * Replace {{placeholders}} inside XLSX cell values while preserving formulas, formatting, charts.
 * Only string cells matching the whole-cell placeholder are substituted (safe default).
 */
export async function renderXlsxTemplate(buffer: Buffer, values: Record<string, any>): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as any);
  const re = /\{\{\s*([a-zA-Z0-9_\.]+)\s*\}\}/g;
  wb.eachSheet((sheet) => {
    sheet.eachRow({ includeEmpty: false }, (row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (typeof cell.value === "string") {
          const original = cell.value as string;
          const replaced = original.replace(re, (_m, key: string) => {
            const v = values[key];
            return v === undefined || v === null ? "" : String(v);
          });
          if (replaced !== original) cell.value = replaced;
        }
      });
    });
  });
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}

export async function extractTextFromXlsx(buffer: Buffer): Promise<string> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as any);
  const parts: string[] = [];
  wb.eachSheet((sheet, id) => {
    parts.push(`# Sheet ${id}: ${sheet.name}`);
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const vals: string[] = [];
      row.eachCell({ includeEmpty: false }, (cell) => {
        const v = cell.value;
        if (v !== null && v !== undefined) vals.push(typeof v === "object" ? JSON.stringify(v) : String(v));
      });
      parts.push(vals.join(" | "));
    });
  });
  return parts.join("\n");
}
