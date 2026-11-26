import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import PizZip from "pizzip";
import mammoth from "mammoth";
import { applyTemplateFormatting, summarizeDocx } from "../src/lib/documents/reformat";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

function docx(files: { ct: string; doc: string; styles?: string; footer?: string }): Buffer {
  const zip = new PizZip();
  zip.file("[Content_Types].xml", files.ct);
  zip.folder("_rels")!.file(
    ".rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.folder("word")!.file("document.xml", files.doc);
  if (files.styles) zip.folder("word")!.file("styles.xml", files.styles);
  if (files.footer) zip.folder("word")!.file("footer1.xml", files.footer);
  return zip.generate({ type: "nodebuffer" }) as Buffer;
}

const CT = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

function richTemplate(): Buffer {
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles ${W}>
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="28"/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:line="360" w:lineRule="auto"/><w:ind w:firstLine="709"/></w:pPr><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
</w:styles>`;
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${W}><w:body>
<w:p><w:r><w:t>Namuna matni</w:t></w:r></w:p>
<w:sectPr><w:footerReference w:type="default" r:id="rId9"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>
</w:body></w:document>`;
  const footer = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr ${W} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  return docx({ ct: CT, doc, styles, footer });
}

function studentDoc(): Buffer {
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${W}><w:body>
<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/></w:rPr><w:t>Kirish</w:t></w:r></w:p>
<w:p><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">Bu mening ishim. </w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/><w:b/></w:rPr><w:t>Muhim</w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/></w:rPr><w:t>.</w:t></w:r></w:p>
<w:tbl><w:tr><w:tc><w:p><w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="22"/></w:rPr><w:t>Katak A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="22"/></w:rPr><w:t>Katak B</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
<w:p><w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:sz w:val="22"/></w:rPr><w:t>Oxirgi xatboshi matni.</w:t></w:r></w:p>
<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
</w:body></w:document>`;
  return docx({ ct: CT, doc });
}

describe("reformat engine — apply template styles to student content", () => {
  it("reads template rules", () => {
    const res = applyTemplateFormatting(studentDoc(), richTemplate());
    expect(res.rules.fontFamily).toBe("Times New Roman");
    expect(res.rules.fontSizePt).toBe(14);
    expect(res.rules.lineSpacing).toBe(1.5);
    expect(res.rules.firstLineIndentCm).toBeCloseTo(1.25, 1);
    expect(res.rules.margins?.leftCm).toBeCloseTo(2, 1);
    expect(res.rules.pageNumbering).toBe(true);
    expect(res.rules.pageNumberLocation).toBe("footer");
    expect(res.rules.headings.find((h) => h.level === 1)?.fontSizePt).toBe(16);
  });

  it("detects the student's original formatting", () => {
    const before = summarizeDocx(studentDoc());
    expect(before.fontFamily).toBe("Arial");
    expect(before.fontSizePt).toBe(11);
  });

  it("preserves ALL student content (not the template's)", async () => {
    const res = applyTemplateFormatting(studentDoc(), richTemplate());
    const text = (await mammoth.extractRawText({ buffer: res.buffer })).value;
    expect(text).toContain("Kirish");
    expect(text).toContain("Bu mening ishim");
    expect(text).toContain("Muhim");
    expect(text).toContain("Katak A");
    expect(text).toContain("Katak B");
    expect(text).toContain("Oxirgi xatboshi");
    // The template's own body text must NOT leak into the output
    expect(text).not.toContain("Namuna matni");
  });

  it("applies the template font and size to the student's runs", () => {
    const res = applyTemplateFormatting(studentDoc(), richTemplate());
    const xml = new PizZip(res.buffer).file("word/document.xml")!.asText();
    expect(xml).toContain('w:ascii="Times New Roman"');
    expect(xml).not.toContain("Arial");
    expect(xml).toContain('w:sz w:val="28"'); // body 14pt
    expect(xml).toContain('w:sz w:val="32"'); // heading kept at 16pt
  });

  it("applies line spacing, indent, margins and page size from the template", () => {
    const res = applyTemplateFormatting(studentDoc(), richTemplate());
    const xml = new PizZip(res.buffer).file("word/document.xml")!.asText();
    expect(xml).toContain('w:line="360"');
    expect(xml).toContain('w:firstLine="709"');
    expect(xml).toContain('w:left="1134"');
    expect(xml).toContain('w:w="11906"');
  });

  it("adds page numbering wired into the section properties", () => {
    const res = applyTemplateFormatting(studentDoc(), richTemplate());
    const zip = new PizZip(res.buffer);
    const xml = zip.file("word/document.xml")!.asText();
    expect(zip.file("word/footer1.xml")).toBeTruthy();
    expect(xml).toContain("w:footerReference");
    const rels = zip.file("word/_rels/document.xml.rels")!.asText();
    expect(rels).toContain("/relationships/footer");
  });

  it("keeps bold emphasis and does not indent heading/table paragraphs", () => {
    const res = applyTemplateFormatting(studentDoc(), richTemplate());
    const xml = new PizZip(res.buffer).file("word/document.xml")!.asText();
    expect(xml).toContain("<w:b/>");
    // the heading paragraph (pStyle Heading1) should not get a firstLine indent
    const headingPara = xml.match(/<w:p>[\s\S]*?Heading1[\s\S]*?<\/w:p>/);
    expect(headingPara && headingPara[0].includes("firstLine")).toBe(false);
  });

  it("reports the applied fixes and marks the file as non-conforming", () => {
    const res = applyTemplateFormatting(studentDoc(), richTemplate());
    expect(res.conforms).toBe(false);
    expect(res.appliedFixes.some((f) => f.includes("Times New Roman"))).toBe(true);
    expect(res.appliedFixes.some((f) => f.toLowerCase().includes("oʻlcham") || f.includes("pt"))).toBe(true);
  });

  it("produces a valid re-openable docx package", () => {
    const res = applyTemplateFormatting(studentDoc(), richTemplate());
    // Must round-trip through PizZip and expose the main part
    const zip = new PizZip(res.buffer);
    expect(zip.file("word/document.xml")).toBeTruthy();
    expect(zip.file("[Content_Types].xml")!.asText()).toContain("footer+xml");
  });

  it("degrades gracefully on a minimal template that defines no rules", async () => {
    const minimalTemplate = docx({
      ct: CT,
      doc: `<?xml version="1.0"?><w:document ${W}><w:body><w:p><w:r><w:t>namuna</w:t></w:r></w:p></w:body></w:document>`,
    });
    const res = applyTemplateFormatting(studentDoc(), minimalTemplate);
    const text = (await mammoth.extractRawText({ buffer: res.buffer })).value;
    // Student content still preserved even when there is nothing to enforce
    expect(text).toContain("Kirish");
    expect(text).toContain("Oxirgi xatboshi");
    expect(text).not.toContain("namuna");
  });

  it("reformats the real demo files (student content kept, template not returned)", async () => {
    const tplPath = path.join(__dirname, "../demo/shablon_laboratoriya.docx");
    const stuPath = path.join(__dirname, "../demo/talabalar_demo/Aziza_Karimova.docx");
    if (!fs.existsSync(tplPath) || !fs.existsSync(stuPath)) return; // demo files optional
    const template = fs.readFileSync(tplPath);
    const student = fs.readFileSync(stuPath);
    const res = applyTemplateFormatting(student, template);
    const text = (await mammoth.extractRawText({ buffer: res.buffer })).value;
    expect(text).toContain("LABORATORIYA ISHI HISOBOTI"); // student's own heading
    expect(text).toContain("Massivlar bilan ishlash"); // student's own content
    expect(text).not.toContain("{{"); // and definitely not raw template placeholders
    expect(text).not.toContain("ISHNING MAQSADI"); // template body text must not leak in
  });
});
