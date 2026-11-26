import PizZip from "pizzip";
import JSZip from "jszip";
import { promises as fs } from "fs";
import path from "path";

/**
 * Generate realistic demo fixtures for the document-formatting checker:
 *
 *  - shablon_laboratoriya.docx — a TEMPLATE that defines real formatting rules
 *    (Times New Roman 14pt, 1.5 line spacing, 1.25cm first-line indent, A4 with
 *    2cm margins, Heading 1/2 styles, and a centered page number in the footer).
 *
 *  - talabalar.zip — STUDENT reports that are mis-formatted on purpose
 *    (Arial 11pt, single spacing, no indent, wrong margins, no page numbers).
 *    Running them through the checker keeps each student's own text and applies
 *    the template's styles.
 */

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

type DocxParts = {
  body: string;
  withStyles?: boolean;
  withFooter?: boolean;
};

function buildDocx(parts: DocxParts): Buffer {
  const { body, withStyles, withFooter } = parts;
  const zip = new PizZip();

  const overrides = [
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>`,
    withStyles ? `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` : "",
    withStyles ? `<Override PartName="/word/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>` : "",
    withFooter ? `<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>` : "",
  ].join("");

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
${overrides}
</Types>`
  );

  const rels = [
    `<Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/>`,
  ];
  zip.folder("_rels")!.file(
    ".rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`
  );

  const docRels: string[] = [];
  if (withStyles) docRels.push(`<Relationship Id="rIdStyles" Type="${R}/styles" Target="styles.xml"/>`);
  if (withStyles) docRels.push(`<Relationship Id="rIdTheme" Type="${R}/theme" Target="theme/theme1.xml"/>`);
  if (withFooter) docRels.push(`<Relationship Id="rIdFooter" Type="${R}/footer" Target="footer1.xml"/>`);
  if (docRels.length) {
    zip.folder("word")!.folder("_rels")!.file(
      "document.xml.rels",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${docRels.join("")}</Relationships>`
    );
  }

  zip.folder("word")!.file(
    "document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W}" xmlns:r="${R}"><w:body>${body}</w:body></w:document>`
  );

  if (withStyles) {
    zip.folder("word")!.file("styles.xml", stylesXml());
    zip.folder("word")!.folder("theme")!.file("theme1.xml", themeXml());
  }
  if (withFooter) {
    zip.folder("word")!.file("footer1.xml", footerXml());
  }

  return zip.generate({ type: "nodebuffer" });
}

// --- Template formatting rules -------------------------------------------------

function stylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W}">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:line="360" w:lineRule="auto"/><w:ind w:firstLine="709"/><w:jc w:val="both"/></w:pPr><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:line="360" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:line="360" w:lineRule="auto"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
</w:styles>`;
}

function themeXml(): string {
  // Minimal theme that maps the minor/major fonts to Times New Roman.
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office"><a:themeElements><a:clrScheme name="Office"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2><a:accent1><a:srgbClr val="4472C4"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2><a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4><a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="Office"><a:majorFont><a:latin typeface="Times New Roman"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Times New Roman"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

function footerXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="${W}" xmlns:r="${R}"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
}

// twips helpers
const CM = 567;
const A4 = { w: 11906, h: 16838 };
function sectPr(marginCm: number, withFooter: boolean): string {
  const m = Math.round(marginCm * CM);
  const ref = withFooter ? `<w:footerReference w:type="default" r:id="rIdFooter"/>` : "";
  return `<w:sectPr>${ref}<w:pgSz w:w="${A4.w}" w:h="${A4.h}"/><w:pgMar w:top="${m}" w:right="${m}" w:bottom="${m}" w:left="${Math.round(2.5 * CM)}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>`;
}

// --- Paragraph builders --------------------------------------------------------

type RunFmt = { bold?: boolean; font?: string; sizeHalf?: number };
function para(text: string, opts?: { style?: string; align?: string; run?: RunFmt; paraFmt?: string }): string {
  const run = opts?.run || {};
  const rPr =
    run.bold || run.font || run.sizeHalf
      ? `<w:rPr>${run.font ? `<w:rFonts w:ascii="${run.font}" w:hAnsi="${run.font}" w:cs="${run.font}"/>` : ""}${run.bold ? "<w:b/>" : ""}${run.sizeHalf ? `<w:sz w:val="${run.sizeHalf}"/><w:szCs w:val="${run.sizeHalf}"/>` : ""}</w:rPr>`
      : "";
  const ppr =
    opts?.style || opts?.align || opts?.paraFmt
      ? `<w:pPr>${opts?.style ? `<w:pStyle w:val="${opts.style}"/>` : ""}${opts?.paraFmt || ""}${opts?.align ? `<w:jc w:val="${opts.align}"/>` : ""}</w:pPr>`
      : "";
  return `<w:p>${ppr}<w:r>${rPr}<w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
}

// --- Template body (sample; its text is never returned to students) ------------

const templateBody =
  [
    para("TOSHKENT AXBOROT TEXNOLOGIYALARI UNIVERSITETI", { style: "Heading1" }),
    para("LABORATORIYA ISHI HISOBOTI (NAMUNA)", { style: "Heading1" }),
    para(""),
    para("1. ISHNING MAQSADI", { style: "Heading2" }),
    para("Ushbu bo'limda ishning maqsadi yoziladi."),
    para("2. NAZARIY QISM", { style: "Heading2" }),
    para("Ushbu bo'limda nazariy ma'lumotlar keltiriladi."),
    para("3. AMALIY QISM", { style: "Heading2" }),
    para("Ushbu bo'limda bajarilgan amaliy ishlar yoziladi."),
    para("4. XULOSA", { style: "Heading2" }),
    para("Ushbu bo'limda xulosa yoziladi."),
  ].join("") + sectPr(2, true);

// --- Student reports (mis-formatted on purpose: Arial 11pt, single spacing) ----

const ARIAL: RunFmt = { font: "Arial", sizeHalf: 22 }; // 11pt
const students = [
  {
    name: "Aziza Karimova",
    group: "714-24",
    title: "Massivlar bilan ishlash",
    goal: "Massivlar bilan ishlash algoritmlarini va saralash usullarini o'rganish.",
    theory: "Massiv — bir xil turdagi elementlarning tartiblangan to'plami bo'lib, indeks orqali murojaat qilinadi.",
    practice: "Bubble sort va quick sort algoritmlari dasturda amalga oshirildi va vaqt bo'yicha solishtirildi.",
    conclusion: "Saralash algoritmlarining murakkabligi va qo'llanish sohalari o'rganildi.",
  },
  {
    name: "Bobur Rahimov",
    group: "714-24",
    title: "Bog'langan ro'yxatlar (Linked List)",
    goal: "Bir va ikki yo'nalishli bog'langan ro'yxatlar bilan ishlashni o'rganish.",
    theory: "Bog'langan ro'yxat — har bir element keyingisiga ko'rsatkich orqali bog'langan dinamik struktura.",
    practice: "Ro'yxatga element qo'shish, o'chirish va qidirish funksiyalari yozildi.",
    conclusion: "Dinamik ma'lumot strukturalarining afzalliklari amalda ko'rildi.",
  },
  {
    name: "Dilshod Umarov",
    group: "715-24",
    title: "Binary Search Tree",
    goal: "Ikkilik qidiruv daraxtini qurish va unda qidirishni amalga oshirish.",
    theory: "BST — har bir tugunning chap bola kichik, o'ng bola katta qiymatga ega bo'lgan daraxt.",
    practice: "Daraxtga qo'shish, qidirish va aylanib chiqish (traversal) funksiyalari ishlab chiqildi.",
    conclusion: "Daraxt strukturasi orqali qidiruv tezligi logarifmik bo'lishi tasdiqlandi.",
  },
  {
    name: "Eldor Nazarov",
    group: "714-24",
    title: "Hash jadvallar",
    goal: "Hash jadval qurish va kolliziyalarni hal qilish usullarini o'rganish.",
    theory: "Hash jadval — kalitni indeksga aylantiruvchi hash funksiya asosida ishlaydigan struktura.",
    practice: "Zanjirli (chaining) usul bilan kolliziyalar hal qilindi.",
    conclusion: "Hash jadvallar O(1) o'rtacha qidiruv tezligini ta'minlashi ko'rsatildi.",
  },
  {
    name: "Feruza Qosimova",
    group: "715-24",
    title: "Graflar: DFS va BFS",
    goal: "Graflarda chuqurlik (DFS) va kenglik (BFS) bo'yicha aylanishni qo'llash.",
    theory: "Graf — tugunlar va ularni bog'lovchi qirralardan iborat struktura.",
    practice: "DFS va BFS algoritmlari qo'shni ro'yxat asosida dasturlashtirildi.",
    conclusion: "Ikkala algoritmning qo'llanish sohalari va farqlari aniqlandi.",
  },
];

function studentDocx(s: (typeof students)[number]): Buffer {
  // Note: no styles.xml, Arial 11pt runs, single spacing, no indent, 2.5cm margins
  const h = (t: string) => para(t, { run: { ...ARIAL, bold: true } }); // bold line, not a real heading style
  const body =
    [
      para("LABORATORIYA ISHI HISOBOTI", { align: "center", run: { ...ARIAL, bold: true } }),
      para(""),
      para(`Bajardi: ${s.name}`, { run: ARIAL }),
      para(`Guruh: ${s.group}`, { run: ARIAL }),
      para(`Mavzu: ${s.title}`, { run: ARIAL }),
      para(""),
      h("1. Ishning maqsadi"),
      para(s.goal, { run: ARIAL }),
      h("2. Nazariy qism"),
      para(s.theory, { run: ARIAL }),
      h("3. Amaliy qism"),
      para(s.practice, { run: ARIAL }),
      h("4. Xulosa"),
      para(s.conclusion, { run: ARIAL }),
    ].join("") + `<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>`;
  return buildDocx({ body });
}

async function main() {
  const outDir = path.resolve("demo");
  await fs.mkdir(outDir, { recursive: true });

  const tpl = buildDocx({ body: templateBody, withStyles: true, withFooter: true });
  await fs.writeFile(path.join(outDir, "shablon_laboratoriya.docx"), tpl);

  const demoStudentsDir = path.join(outDir, "talabalar_demo");
  await fs.mkdir(demoStudentsDir, { recursive: true });

  const zip = new JSZip();
  for (const s of students) {
    const file = studentDocx(s);
    const fname = s.name.replace(/\s+/g, "_") + ".docx";
    zip.file(fname, file);
    await fs.writeFile(path.join(demoStudentsDir, fname), file);
  }
  const zipBuf = await zip.generateAsync({ type: "nodebuffer" });
  await fs.writeFile(path.join(outDir, "talabalar.zip"), zipBuf);
  await fs.writeFile(path.join(outDir, "talabalar_demo.zip"), zipBuf);

  console.log("Demo fayllar yaratildi:");
  console.log("  " + path.join(outDir, "shablon_laboratoriya.docx") + "  (shablon: TNR 14pt, 1.5, 1.25sm, A4 2sm, sahifa raqami)");
  console.log("  " + path.join(outDir, "talabalar.zip") + "  (5 ta talaba, Arial 11pt — qasddan xato formatlangan)");
  console.log("");
  console.log("Tekshiruvchi har bir talabaning MATNINI saqlab, shablon stillarini qo'llaydi.");
}

main();
