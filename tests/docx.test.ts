import { describe, it, expect } from "vitest";
import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { renderDocxTemplate, detectDocxPlaceholders } from "../src/lib/documents/docx";

/** Build a minimal in-memory .docx containing {{student_name}} and {{assignment_title}} */
function buildTemplate(): Buffer {
  const zip = new PizZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);
  zip.folder("_rels")!.file(".rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);
  const body = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>Talaba: {{student_name}}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Topshiriq: {{assignment_title}}</w:t></w:r></w:p>
  </w:body>
</w:document>`;
  zip.folder("word")!.file("document.xml", body);
  return zip.generate({ type: "nodebuffer" });
}

describe("docx engine", () => {
  it("detects placeholders", async () => {
    const buf = buildTemplate();
    const keys = await detectDocxPlaceholders(buf);
    expect(keys.sort()).toEqual(["assignment_title", "student_name"]);
  });

  it("renders values preserving the surrounding text", async () => {
    const buf = buildTemplate();
    const out = renderDocxTemplate(buf, { student_name: "Aziza Karimova", assignment_title: "Laboratoriya 1" });
    const zip = new PizZip(out);
    const doc = new Docxtemplater(zip, { delimiters: { start: "{{", end: "}}" } });
    const xml = (doc.getZip() as any).file("word/document.xml").asText();
    expect(xml).toContain("Aziza Karimova");
    expect(xml).toContain("Laboratoriya 1");
    expect(xml).toContain("Talaba:");
    expect(xml).not.toContain("{{");
  });
});
