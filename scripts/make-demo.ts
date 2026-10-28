import PizZip from "pizzip";
import JSZip from "jszip";
import { promises as fs } from "fs";
import path from "path";

/** Create a minimal .docx containing a laboratory report template with placeholders. */
function buildDocx(bodyXml: string): Buffer {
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
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyXml}</w:body>
</w:document>`;
  zip.folder("word")!.file("document.xml", doc);
  return zip.generate({ type: "nodebuffer" });
}

function p(text: string, opts?: { bold?: boolean; size?: number; align?: "center" | "left" }) {
  const bold = opts?.bold ? `<w:rPr><w:b/>${opts.size ? `<w:sz w:val="${opts.size}"/>` : ""}</w:rPr>` : opts?.size ? `<w:rPr><w:sz w:val="${opts.size}"/></w:rPr>` : "";
  const align = opts?.align === "center" ? `<w:pPr><w:jc w:val="center"/></w:pPr>` : "";
  return `<w:p>${align}<w:r>${bold}<w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
}

const templateBody = [
  p("TOSHKENT AXBOROT TEXNOLOGIYALARI UNIVERSITETI", { bold: true, size: 28, align: "center" }),
  p("Kafedra: {{department}}", { align: "center" }),
  p("", {}),
  p("LABORATORIYA ISHI № {{work_number}}", { bold: true, size: 28, align: "center" }),
  p("Mavzu: {{work_title}}", { bold: true, align: "center" }),
  p("", {}),
  p("Bajardi: {{student_name}}"),
  p("Guruh: {{group}}"),
  p("Fan: {{subject}}"),
  p("Qabul qildi: {{teacher_name}}"),
  p("Sana: {{work_date}}"),
  p("", {}),
  p("1. ISHNING MAQSADI", { bold: true }),
  p("{{work_goal}}"),
  p("", {}),
  p("2. NAZARIY QISM", { bold: true }),
  p("{{theory}}"),
  p("", {}),
  p("3. AMALIY QISM", { bold: true }),
  p("{{practice}}"),
  p("", {}),
  p("4. XULOSA", { bold: true }),
  p("{{conclusion}}"),
  p("", {}),
  p("Toshkent — 2026", { align: "center" }),
].join("");

const students = [
  { name: "Aziza Karimova", group: "714-24", goal: "Massivlar bilan ishlashni o'rganish va saralash algoritmlarini tahlil qilish.", conclusion: "Bubble sort va quick sort algoritmlari o'rganildi va amaliyotda sinab ko'rildi." },
  { name: "Bobur Rahimov", group: "714-24", goal: "Linked list ma'lumot strukturasi bilan ishlashni o'rganish.", conclusion: "Bir yo'nalishli va ikki yo'nalishli ro'yxatlar yaratildi va ularning tezligi o'lchandi." },
  { name: "Dilshod Umarov", group: "715-24", goal: "Binary search tree qurish va qidirishni amalga oshirish.", conclusion: "BST yaratildi, insert va search funksiyalari ishladi." },
  // Missing goal — should produce an error
  { name: "Eldor Nazarov", group: "714-24", goal: "", conclusion: "Hash table qurilib, kolliziyalarni hal qilish usullari qo'llanildi." },
  // Missing conclusion — error
  { name: "Feruza Qosimova", group: "715-24", goal: "Graflar ustida DFS va BFS algoritmlarini qo'llash.", conclusion: "" },
];

function studentDocx(s: typeof students[number]) {
  const body = [
    p(`Mavzu: Ma'lumot strukturalari`),
    p(``),
    p(`Bajardi: ${s.name}`),
    p(`Guruh: ${s.group}`),
    p(`Fan: Algoritmlar va ma'lumot strukturalari`),
    p(``),
    p(`Ishning maqsadi: ${s.goal}`),
    p(``),
    p(`Xulosa: ${s.conclusion}`),
  ].join("");
  return buildDocx(body);
}

async function main() {
  const outDir = path.resolve("demo");
  await fs.mkdir(outDir, { recursive: true });

  // 1. Template
  const tpl = buildDocx(templateBody);
  await fs.writeFile(path.join(outDir, "shablon_laboratoriya.docx"), tpl);

  // 2. Students ZIP
  const zip = new JSZip();
  for (const s of students) {
    const file = studentDocx(s);
    const fname = s.name.replace(/\s+/g, "_") + ".docx";
    zip.file(fname, file);
  }
  const zipBuf = await zip.generateAsync({ type: "nodebuffer" });
  await fs.writeFile(path.join(outDir, "talabalar.zip"), zipBuf);

  console.log("Yaratildi:");
  console.log("  " + path.join(outDir, "shablon_laboratoriya.docx"));
  console.log("  " + path.join(outDir, "talabalar.zip"));
  console.log("");
  console.log("Shablondagi placeholderlar:");
  console.log("  {{department}} {{work_number}} {{work_title}} {{student_name}} {{group}}");
  console.log("  {{subject}} {{teacher_name}} {{work_date}} {{work_goal}} {{theory}}");
  console.log("  {{practice}} {{conclusion}}");
  console.log("");
  console.log("ZIP ichida 5 talaba fayli. Eldor Nazarov va Feruza Qosimova fayllarida qasddan");
  console.log("yetishmayotgan maydonlar bor - 'xato' statusda chiqadi.");
}

main();
