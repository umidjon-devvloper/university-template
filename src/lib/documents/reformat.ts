import PizZip from "pizzip";
import JSZip from "jszip";
import path from "path";

/**
 * Document re-formatting engine.
 *
 * The platform's job is NOT to return the teacher's template. It is to take the
 * STUDENT's document (their real text, headings, lists, tables) and apply the
 * STYLE rules defined by the teacher's template (font family, font size, line
 * spacing, page margins, paragraph indent, heading styles, page numbering).
 *
 * This module operates directly on the OOXML (`word/document.xml`, `styles.xml`,
 * `theme1.xml`, section properties) so the student's content is preserved byte
 * for byte while only its formatting is normalised to the template.
 */

const TWIPS_PER_CM = 567; // 1 cm = 567 twips (1440 twips / 2.54)

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type HeadingRule = { level: number; fontSizePt?: number; bold?: boolean };

export type StyleSummary = {
  fontFamily: string | null;
  fontSizePt: number | null;
  lineSpacing: number | null; // multiple, e.g. 1.5
  firstLineIndentCm: number | null;
  margins: { topCm?: number; rightCm?: number; bottomCm?: number; leftCm?: number } | null;
  pageNumbering: boolean;
  pageNumberLocation: "header" | "footer" | null;
  headings: HeadingRule[];
};

export type ReformatResult = {
  buffer: Buffer;
  rules: StyleSummary; // what the template requires
  before: StyleSummary; // what the student file had
  appliedFixes: string[]; // human-readable list of corrections
  conforms: boolean; // true when nothing needed fixing
};

// ---------------------------------------------------------------------------
// Internal apply spec (concrete OOXML values pulled from the template)
// ---------------------------------------------------------------------------

type ApplySpec = {
  fontName: string | null;
  szHalf: number | null; // base body font size in half-points (14pt -> 28)
  headingSz: Record<number, number>; // level -> half-points
  headingBold: Record<number, boolean>;
  spacing: { line: string; lineRule: string } | null;
  firstLineTwips: number | null;
  pgMar: Record<string, string> | null;
  pgSz: Record<string, string> | null;
  pageNum: { location: "header" | "footer"; align: string } | null;
};

// ---------------------------------------------------------------------------
// Small XML helpers
// ---------------------------------------------------------------------------

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\bw:${name}\\s*=\\s*"([^"]*)"`));
  return m ? m[1] : null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function zipText(zip: PizZip, path: string): string | null {
  const f = zip.file(path);
  return f ? f.asText() : null;
}

/**
 * Mask every balanced `<tag>...</tag>` block (nesting-aware) with a token so the
 * remaining string can be processed without touching those blocks. Only matches
 * the exact tag (e.g. `w:tbl`, not `w:tblPr`).
 */
function maskBalanced(xml: string, tagName: string): { masked: string; blocks: string[] } {
  const re = new RegExp(`<${tagName}(?=[\\s/>])|</${tagName}>`, "g");
  const blocks: string[] = [];
  let out = "";
  let cursor = 0;
  let depth = 0;
  let blockStart = -1;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const isClose = m[0].startsWith("</");
    const selfClose = !isClose && /\/>$/.test(m[0]); // never true for our open pattern but safe
    if (!isClose) {
      if (depth === 0) {
        blockStart = m.index;
        out += xml.slice(cursor, m.index);
      }
      if (!selfClose) depth++;
    } else {
      depth--;
      if (depth === 0 && blockStart >= 0) {
        const end = m.index + m[0].length;
        blocks.push(xml.slice(blockStart, end));
        out += `@@BLOCK_${tagName.replace(/[^a-z]/gi, "")}_${blocks.length - 1}@@`;
        cursor = end;
        blockStart = -1;
      }
    }
  }
  out += xml.slice(cursor);
  return { masked: out, blocks };
}

function unmask(xml: string, tagName: string, blocks: string[]): string {
  const key = tagName.replace(/[^a-z]/gi, "");
  return xml.replace(new RegExp(`@@BLOCK_${key}_(\\d+)@@`, "g"), (_m, i) => blocks[Number(i)] ?? "");
}

// ---------------------------------------------------------------------------
// Template style extraction
// ---------------------------------------------------------------------------

function resolveThemeFont(stylesRfonts: string | null, themeXml: string | null): string | null {
  if (!stylesRfonts) return null;
  const explicit = attr(stylesRfonts, "ascii") || attr(stylesRfonts, "hAnsi");
  if (explicit) return explicit;
  const themeRef = attr(stylesRfonts, "asciiTheme") || attr(stylesRfonts, "hAnsiTheme");
  if (themeRef && themeXml) {
    const group = /major/i.test(themeRef) ? "majorFont" : "minorFont";
    const g = themeXml.match(new RegExp(`<a:${group}>([\\s\\S]*?)</a:${group}>`));
    if (g) {
      const latin = g[1].match(/<a:latin\b[^>]*typeface="([^"]*)"/);
      if (latin && latin[1]) return latin[1];
    }
  }
  return null;
}

function extractApplySpec(templateZip: PizZip): ApplySpec {
  const stylesXml = zipText(templateZip, "word/styles.xml") || "";
  const themeXml = zipText(templateZip, "word/theme/theme1.xml");
  const docXml = zipText(templateZip, "word/document.xml") || "";

  // --- docDefaults ---
  let defFont: string | null = null;
  let defSz: number | null = null;
  const docDef = stylesXml.match(/<w:docDefaults>[\s\S]*?<w:rPrDefault>([\s\S]*?)<\/w:rPrDefault>/);
  if (docDef) {
    const rFonts = docDef[1].match(/<w:rFonts\b[^>]*\/?>/);
    defFont = resolveThemeFont(rFonts ? rFonts[0] : null, themeXml);
    const sz = docDef[1].match(/<w:sz\b[^>]*\/>/);
    if (sz) defSz = Number(attr(sz[0], "val")) || null;
  }

  // --- Normal style ---
  let normalFont: string | null = null;
  let normalSz: number | null = null;
  let spacing: { line: string; lineRule: string } | null = null;
  let firstLineTwips: number | null = null;
  const normal = stylesXml.match(/<w:style\b[^>]*w:styleId="Normal"[^>]*>([\s\S]*?)<\/w:style>/);
  if (normal) {
    const body = normal[1];
    const rFonts = body.match(/<w:rFonts\b[^>]*\/?>/);
    normalFont = resolveThemeFont(rFonts ? rFonts[0] : null, themeXml);
    const sz = body.match(/<w:sz\b[^>]*\/>/);
    if (sz) normalSz = Number(attr(sz[0], "val")) || null;
    const sp = body.match(/<w:spacing\b[^>]*\/>/);
    if (sp) {
      const line = attr(sp[0], "line");
      if (line) spacing = { line, lineRule: attr(sp[0], "lineRule") || "auto" };
    }
    const ind = body.match(/<w:ind\b[^>]*\/>/);
    if (ind) {
      const fl = attr(ind[0], "firstLine");
      if (fl) firstLineTwips = Number(fl) || null;
    }
  }

  // --- heading styles ---
  const headingSz: Record<number, number> = {};
  const headingBold: Record<number, boolean> = {};
  const styleRe = /<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g;
  let sm: RegExpExecArray | null;
  while ((sm = styleRe.exec(stylesXml)) !== null) {
    const id = sm[1];
    const body = sm[2];
    let level = 0;
    const idMatch = id.match(/^Heading(\d)$/i);
    if (idMatch) level = Number(idMatch[1]);
    else {
      const nameMatch = body.match(/<w:name\b[^>]*w:val="heading\s*(\d)"/i);
      if (nameMatch) level = Number(nameMatch[1]);
    }
    if (level >= 1 && level <= 6) {
      const sz = body.match(/<w:sz\b[^>]*\/>/);
      if (sz) headingSz[level] = Number(attr(sz[0], "val")) || 0;
      headingBold[level] = /<w:b\b[^>]*\/?>(?!<\/)/.test(body) || /<w:b\/>/.test(body) || /<w:b\s/.test(body);
    }
  }

  // --- section properties (margins + page size) from the template document ---
  let pgMar: Record<string, string> | null = null;
  let pgSz: Record<string, string> | null = null;
  const sect = docXml.match(/<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>|<w:sectPr\b[^>]*\/>/);
  if (sect) {
    const mar = sect[0].match(/<w:pgMar\b[^>]*\/>/);
    if (mar) {
      pgMar = {};
      for (const k of ["top", "right", "bottom", "left", "header", "footer", "gutter"]) {
        const v = attr(mar[0], k);
        if (v !== null) pgMar[k] = v;
      }
    }
    const sz = docXml.match(/<w:pgSz\b[^>]*\/>/);
    if (sz) {
      pgSz = {};
      for (const k of ["w", "h", "orient"]) {
        const v = attr(sz[0], k);
        if (v !== null) pgSz[k] = v;
      }
    }
  }

  // --- page numbering (header/footer with a PAGE field) ---
  const pageNum = detectPageNumbering(templateZip);

  return {
    fontName: normalFont || defFont,
    szHalf: normalSz || defSz,
    headingSz,
    headingBold,
    spacing,
    firstLineTwips,
    pgMar,
    pgSz,
    pageNum,
  };
}

function detectPageNumbering(zip: PizZip): { location: "header" | "footer"; align: string } | null {
  const names = Object.keys((zip as any).files || {});
  for (const name of names) {
    const m = name.match(/^word\/(header|footer)\d*\.xml$/);
    if (!m) continue;
    const xml = zipText(zip, name);
    if (!xml) continue;
    const hasField =
      /<w:instrText[^>]*>[^<]*\bPAGE\b/.test(xml) || /<w:fldSimple\b[^>]*w:instr="[^"]*\bPAGE\b/.test(xml);
    if (hasField) {
      // alignment of the paragraph that holds the field
      let align = "center";
      const jc = xml.match(/<w:jc\b[^>]*w:val="([^"]+)"/);
      if (jc) align = jc[1];
      return { location: m[1] as "header" | "footer", align };
    }
  }
  return null;
}

function specToSummary(spec: ApplySpec): StyleSummary {
  return {
    fontFamily: spec.fontName,
    fontSizePt: spec.szHalf ? spec.szHalf / 2 : null,
    lineSpacing:
      spec.spacing && spec.spacing.lineRule === "auto" ? round2(Number(spec.spacing.line) / 240) : null,
    firstLineIndentCm: spec.firstLineTwips ? round2(spec.firstLineTwips / TWIPS_PER_CM) : null,
    margins: spec.pgMar
      ? {
          topCm: spec.pgMar.top ? round2(Number(spec.pgMar.top) / TWIPS_PER_CM) : undefined,
          rightCm: spec.pgMar.right ? round2(Number(spec.pgMar.right) / TWIPS_PER_CM) : undefined,
          bottomCm: spec.pgMar.bottom ? round2(Number(spec.pgMar.bottom) / TWIPS_PER_CM) : undefined,
          leftCm: spec.pgMar.left ? round2(Number(spec.pgMar.left) / TWIPS_PER_CM) : undefined,
        }
      : null,
    pageNumbering: !!spec.pageNum,
    pageNumberLocation: spec.pageNum ? spec.pageNum.location : null,
    headings: Object.keys(spec.headingSz)
      .map((k) => Number(k))
      .sort()
      .map((level) => ({
        level,
        fontSizePt: spec.headingSz[level] ? spec.headingSz[level] / 2 : undefined,
        bold: spec.headingBold[level],
      })),
  };
}

// ---------------------------------------------------------------------------
// Student "before" summary (reads direct formatting + styles)
// ---------------------------------------------------------------------------

export function summarizeDocx(buf: Buffer): StyleSummary {
  const zip = new PizZip(buf);
  return summarizeZip(zip);
}

function mostCommon(values: string[]): string | null {
  if (!values.length) return null;
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  let best: string | null = null;
  let bestN = 0;
  for (const [v, n] of counts) if (n > bestN) ((bestN = n), (best = v));
  return best;
}

function summarizeZip(zip: PizZip): StyleSummary {
  const docXml = zipText(zip, "word/document.xml") || "";
  const themeXml = zipText(zip, "word/theme/theme1.xml");
  const stylesXml = zipText(zip, "word/styles.xml") || "";

  // Dominant direct run formatting
  const fonts: string[] = [];
  const sizes: string[] = [];
  const rFontsRe = /<w:rFonts\b[^>]*\/?>/g;
  let fm: RegExpExecArray | null;
  while ((fm = rFontsRe.exec(docXml)) !== null) {
    const f = resolveThemeFont(fm[0], themeXml);
    if (f) fonts.push(f);
  }
  const szRe = /<w:sz\b[^>]*w:val="(\d+)"/g;
  let zm: RegExpExecArray | null;
  while ((zm = szRe.exec(docXml)) !== null) sizes.push(zm[1]);

  const lines: string[] = [];
  const spRe = /<w:spacing\b[^>]*w:line="(\d+)"[^>]*w:lineRule="auto"/g;
  let lm: RegExpExecArray | null;
  while ((lm = spRe.exec(docXml)) !== null) lines.push(lm[1]);

  const indents: string[] = [];
  const indRe = /<w:ind\b[^>]*w:firstLine="(\d+)"/g;
  let im: RegExpExecArray | null;
  while ((im = indRe.exec(docXml)) !== null) indents.push(im[1]);

  // Fall back to Normal / docDefaults when there is no direct formatting
  const fallback = extractApplySpec(zip);

  const font = mostCommon(fonts) || fallback.fontName;
  const szRaw = mostCommon(sizes);
  const sz = szRaw ? Number(szRaw) : fallback.szHalf;
  const lineRaw = mostCommon(lines);
  const line = lineRaw ? Number(lineRaw) : fallback.spacing ? Number(fallback.spacing.line) : null;
  const indentRaw = mostCommon(indents);
  const indent = indentRaw ? Number(indentRaw) : fallback.firstLineTwips;

  return {
    fontFamily: font,
    fontSizePt: sz ? sz / 2 : null,
    lineSpacing: line ? round2(line / 240) : null,
    firstLineIndentCm: indent ? round2(indent / TWIPS_PER_CM) : null,
    margins: fallback.pgMar
      ? {
          topCm: fallback.pgMar.top ? round2(Number(fallback.pgMar.top) / TWIPS_PER_CM) : undefined,
          rightCm: fallback.pgMar.right ? round2(Number(fallback.pgMar.right) / TWIPS_PER_CM) : undefined,
          bottomCm: fallback.pgMar.bottom ? round2(Number(fallback.pgMar.bottom) / TWIPS_PER_CM) : undefined,
          leftCm: fallback.pgMar.left ? round2(Number(fallback.pgMar.left) / TWIPS_PER_CM) : undefined,
        }
      : null,
    pageNumbering: !!fallback.pageNum,
    pageNumberLocation: fallback.pageNum ? fallback.pageNum.location : null,
    headings: [],
  };
}

// ---------------------------------------------------------------------------
// Run / paragraph stamping
// ---------------------------------------------------------------------------

function buildRunProps(existingInner: string, fontName: string | null, szHalf: number | null): string {
  let rest = existingInner;
  if (fontName) rest = rest.replace(/<w:rFonts\b[^>]*\/>/g, "");
  if (szHalf) rest = rest.replace(/<w:sz\b[^>]*\/>/g, "").replace(/<w:szCs\b[^>]*\/>/g, "");
  const rFonts = fontName ? `<w:rFonts w:ascii="${fontName}" w:hAnsi="${fontName}" w:cs="${fontName}"/>` : "";
  const sz = szHalf ? `<w:sz w:val="${szHalf}"/><w:szCs w:val="${szHalf}"/>` : "";
  return `${rFonts}${rest}${sz}`;
}

/** Stamp font + size onto every run in the chunk. */
function stampRuns(xml: string, fontName: string | null, szHalf: number | null): string {
  return xml.replace(
    /(<w:r\b[^>]*>)(\s*(?:<w:rPr\b[^>]*\/>|<w:rPr>[\s\S]*?<\/w:rPr>))?/g,
    (_full, open: string, rpr?: string) => {
      let inner = "";
      if (rpr) {
        const m = rpr.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/);
        inner = m ? m[1] : "";
      }
      const built = buildRunProps(inner, fontName, szHalf);
      return `${open}<w:rPr>${built}</w:rPr>`;
    }
  );
}

type ParaOptions = {
  fontName: string | null;
  bodySzHalf: number | null;
  headingSz: Record<number, number>;
  headingBold: Record<number, boolean>;
  spacing: { line: string; lineRule: string } | null;
  firstLineTwips: number | null;
  allowIndent: boolean; // false inside tables
};

/** Process a chunk of paragraphs: set spacing/indent on pPr and font/size on runs. */
function stampParagraphs(xml: string, opts: ParaOptions): string {
  return xml.replace(
    /(<w:p\b[^>]*>)(\s*(?:<w:pPr\b[^>]*\/>|<w:pPr>[\s\S]*?<\/w:pPr>))?([\s\S]*?)(<\/w:p>)/g,
    (_full, open: string, ppr: string | undefined, content: string, close: string) => {
      let inner = "";
      if (ppr) {
        const m = ppr.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/);
        inner = m ? m[1] : "";
      }

      // Detect heading / centered
      const styleMatch = inner.match(/<w:pStyle\b[^>]*w:val="([^"]+)"/);
      let headingLevel = 0;
      if (styleMatch) {
        const hm = styleMatch[1].match(/Heading\s*(\d)/i);
        if (hm) headingLevel = Number(hm[1]);
        else if (/^Title$/i.test(styleMatch[1])) headingLevel = 1;
      }
      const isHeading = headingLevel > 0;
      const centered = /<w:jc\b[^>]*w:val="center"/.test(inner);

      // Build new pPr inner with correct child ordering
      let pStyle = "";
      let rest = inner.replace(/<w:pStyle\b[^>]*\/>/, (m) => {
        pStyle = m;
        return "";
      });
      if (opts.spacing) rest = rest.replace(/<w:spacing\b[^>]*\/>/g, "");
      const applyIndent = opts.allowIndent && !isHeading && !centered && opts.firstLineTwips != null;
      if (applyIndent) rest = rest.replace(/<w:ind\b[^>]*\/>/g, "");

      const spacingXml = opts.spacing
        ? `<w:spacing w:line="${opts.spacing.line}" w:lineRule="${opts.spacing.lineRule}"/>`
        : "";
      const indXml = applyIndent ? `<w:ind w:firstLine="${opts.firstLineTwips}"/>` : "";
      const newInner = `${pStyle}${spacingXml}${indXml}${rest}`;
      const newPpr = `<w:pPr>${newInner}</w:pPr>`;

      // Decide run font-size for this paragraph
      const runSz = isHeading && opts.headingSz[headingLevel] ? opts.headingSz[headingLevel] : opts.bodySzHalf;
      const stampedContent = stampRuns(content, opts.fontName, runSz);

      return `${open}${newPpr}${stampedContent}${close}`;
    }
  );
}

// ---------------------------------------------------------------------------
// Section properties + page numbering
// ---------------------------------------------------------------------------

function buildSectPr(existing: string | null, spec: ApplySpec, footerRefRId: string | null, headerRefRId: string | null): string {
  let inner = "";
  if (existing) {
    inner = existing
      .replace(/^<w:sectPr\b[^>]*>/, "")
      .replace(/<\/w:sectPr>$/, "")
      .replace(/^<w:sectPr\b[^>]*\/>$/, "");
  }

  // Pull out existing header/footer references (must stay at the front)
  let refs = "";
  const refRe = /<w:(?:headerReference|footerReference)\b[^>]*\/>/g;
  const existingRefs = inner.match(refRe);
  if (existingRefs) refs = existingRefs.join("");
  inner = inner.replace(refRe, "");

  if (headerRefRId) refs += `<w:headerReference w:type="default" r:id="${headerRefRId}"/>`;
  if (footerRefRId) refs += `<w:footerReference w:type="default" r:id="${footerRefRId}"/>`;

  if (spec.pgSz) inner = inner.replace(/<w:pgSz\b[^>]*\/>/g, "");
  if (spec.pgMar) inner = inner.replace(/<w:pgMar\b[^>]*\/>/g, "");

  const pgSzXml = spec.pgSz
    ? `<w:pgSz ${Object.entries(spec.pgSz)
        .map(([k, v]) => `w:${k}="${v}"`)
        .join(" ")}/>`
    : "";
  const pgMarXml = spec.pgMar
    ? `<w:pgMar ${Object.entries(spec.pgMar)
        .map(([k, v]) => `w:${k}="${v}"`)
        .join(" ")}/>`
    : "";

  return `<w:sectPr>${refs}${pgSzXml}${pgMarXml}${inner}</w:sectPr>`;
}

function ensureRNamespace(docXml: string): string {
  if (/xmlns:r=/.test(docXml)) return docXml;
  return docXml.replace(
    /<w:document\b([^>]*)>/,
    `<w:document$1 xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`
  );
}

function pageFieldPart(kind: "hdr" | "ftr", align: string, fontName: string | null, szHalf: number | null): string {
  const rpr = `<w:rPr>${fontName ? `<w:rFonts w:ascii="${fontName}" w:hAnsi="${fontName}" w:cs="${fontName}"/>` : ""}${
    szHalf ? `<w:sz w:val="${szHalf}"/><w:szCs w:val="${szHalf}"/>` : ""
  }</w:rPr>`;
  const tag = kind === "hdr" ? "w:hdr" : "w:ftr";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<${tag} xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:p><w:pPr><w:jc w:val="${align}"/></w:pPr><w:r>${rpr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rpr}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r>${rpr}<w:fldChar w:fldCharType="end"/></w:r></w:p></${tag}>`;
}

/**
 * Inject a header/footer part carrying a PAGE field, and return the relationship
 * id to reference from the section properties. Best-effort; returns null if it
 * can't be wired safely.
 */
function addPageNumberPart(zip: PizZip, spec: ApplySpec): string | null {
  if (!spec.pageNum) return null;
  const kind = spec.pageNum.location === "header" ? "hdr" : "ftr";
  const prefix = kind === "hdr" ? "header" : "footer";

  // choose a free part name
  let n = 1;
  while (zip.file(`word/${prefix}${n}.xml`)) n++;
  const partName = `${prefix}${n}.xml`;
  zip.file(`word/${partName}`, pageFieldPart(kind, spec.pageNum.align, spec.fontName, spec.szHalf));

  // [Content_Types].xml
  const ctPath = "[Content_Types].xml";
  let ct = zipText(zip, ctPath);
  if (!ct) return null;
  const ctType = kind === "hdr"
    ? "application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml";
  if (!ct.includes(`/word/${partName}`)) {
    ct = ct.replace(/<\/Types>/, `<Override PartName="/word/${partName}" ContentType="${ctType}"/></Types>`);
    zip.file(ctPath, ct);
  }

  // word/_rels/document.xml.rels
  const relsPath = "word/_rels/document.xml.rels";
  let rels = zipText(zip, relsPath);
  if (!rels) {
    rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
  }
  // unique rId
  let maxId = 0;
  const idRe = /Id="rId(\d+)"/g;
  let idm: RegExpExecArray | null;
  while ((idm = idRe.exec(rels)) !== null) maxId = Math.max(maxId, Number(idm[1]));
  const rId = `rId${maxId + 1}`;
  const relType = kind === "hdr"
    ? "http://schemas.openxmlformats.org/officeDocument/2006/relationships/header"
    : "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer";
  rels = rels.replace(
    /<\/Relationships>/,
    `<Relationship Id="${rId}" Type="${relType}" Target="${partName}"/></Relationships>`
  );
  zip.file(relsPath, rels);

  return rId;
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

export function applyTemplateFormatting(studentBuf: Buffer, templateBuf: Buffer): ReformatResult {
  const templateZip = new PizZip(templateBuf);
  const studentZip = new PizZip(studentBuf);

  const docFile = studentZip.file("word/document.xml");
  if (!docFile) throw new Error("Talaba fayli yaroqli .docx emas (document.xml topilmadi)");

  const spec = extractApplySpec(templateZip);
  const rules = specToSummary(spec);
  const before = summarizeZip(studentZip);

  let docXml = ensureRNamespace(docFile.asText());

  // Wire page numbering (best effort) BEFORE we rebuild sectPr so we have the rId.
  let footerRId: string | null = null;
  let headerRId: string | null = null;
  if (spec.pageNum && !before.pageNumbering) {
    try {
      const rId = addPageNumberPart(studentZip, spec);
      if (rId) {
        if (spec.pageNum.location === "header") headerRId = rId;
        else footerRId = rId;
      }
    } catch {
      /* ignore — never break the document over page numbers */
    }
  }

  docXml = docXml.replace(/<w:body\b[^>]*>([\s\S]*)<\/w:body>/, (_full, inner: string) => {
    // 1. separate the trailing section properties
    let body = inner;
    let existingSect: string | null = null;
    const sectMatch = body.match(/(<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>|<w:sectPr\b[^>]*\/>)\s*$/);
    if (sectMatch) {
      existingSect = sectMatch[1];
      body = body.slice(0, sectMatch.index);
    }

    // 2. mask tables so first-line indent isn't applied to cell paragraphs
    const { masked, blocks } = maskBalanced(body, "w:tbl");

    // 3. stamp top-level paragraphs (font, size, spacing, indent)
    let processed = stampParagraphs(masked, {
      fontName: spec.fontName,
      bodySzHalf: spec.szHalf,
      headingSz: spec.headingSz,
      headingBold: spec.headingBold,
      spacing: spec.spacing,
      firstLineTwips: spec.firstLineTwips,
      allowIndent: true,
    });

    // 4. stamp paragraphs inside tables (no first-line indent)
    const processedBlocks = blocks.map((b) =>
      stampParagraphs(b, {
        fontName: spec.fontName,
        bodySzHalf: spec.szHalf,
        headingSz: spec.headingSz,
        headingBold: spec.headingBold,
        spacing: spec.spacing,
        firstLineTwips: spec.firstLineTwips,
        allowIndent: false,
      })
    );
    processed = unmask(processed, "w:tbl", processedBlocks);

    // 5. rebuild section properties (margins / page size / page-number refs)
    const sect = buildSectPr(existingSect, spec, footerRId, headerRId);

    return `<w:body>${processed}${sect}</w:body>`;
  });

  studentZip.file("word/document.xml", docXml);

  const out = studentZip.generate({ type: "nodebuffer", compression: "DEFLATE" });

  const appliedFixes = diffFixes(before, rules);
  return { buffer: out, rules, before, appliedFixes, conforms: appliedFixes.length === 0 };
}

// ---------------------------------------------------------------------------
// High-level input handling (docx / zip / pdf / other)
// ---------------------------------------------------------------------------

export type ReformatOutcome =
  | { kind: "ok"; result: ReformatResult; sourceName: string }
  | { kind: "unsupported"; message: string }
  | { kind: "error"; message: string };

/** Find the first real .docx entry inside a .zip buffer. */
export async function findDocxInZip(zipBuf: Buffer): Promise<{ buffer: Buffer; name: string } | null> {
  const zip = await JSZip.loadAsync(zipBuf);
  const entries = Object.values(zip.files).filter((f) => !f.dir);
  for (const entry of entries) {
    const base = path.basename(entry.name);
    if (base.startsWith(".") || entry.name.includes("__MACOSX")) continue;
    if (base.toLowerCase().endsWith(".docx")) {
      const buffer = Buffer.from(await entry.async("nodebuffer"));
      return { buffer, name: base };
    }
  }
  return null;
}

/**
 * Reformat an uploaded student file against a template, resolving the input type
 * first. Only .docx (directly, or found inside a .zip) can be reformatted.
 *  - .pdf  → cannot be reformatted (returns a clear warning)
 *  - .zip  → the first .docx inside is used
 *  - other → unsupported
 */
export async function reformatUploadedFile(
  file: { buffer: Buffer; filename: string },
  templateBuf: Buffer
): Promise<ReformatOutcome> {
  const ext = path.extname(file.filename).toLowerCase();
  try {
    if (ext === ".docx") {
      return { kind: "ok", result: applyTemplateFormatting(file.buffer, templateBuf), sourceName: file.filename };
    }
    if (ext === ".zip") {
      const inner = await findDocxInZip(file.buffer);
      if (!inner) {
        return { kind: "unsupported", message: "ZIP arxiv ichida .docx fayl topilmadi." };
      }
      return { kind: "ok", result: applyTemplateFormatting(inner.buffer, templateBuf), sourceName: inner.name };
    }
    if (ext === ".pdf") {
      return {
        kind: "unsupported",
        message: "PDF faylni toʻgʻrilab boʻlmaydi. Iltimos, hujjatni .docx formatida yuklang.",
      };
    }
    return {
      kind: "unsupported",
      message: `Bu format toʻgʻrilash uchun qoʻllab-quvvatlanmaydi: ${ext || "nomaʼlum"}. Faqat .docx (yoki ichida .docx boʻlgan .zip).`,
    };
  } catch (e: any) {
    return { kind: "error", message: e?.message || String(e) };
  }
}

// ---------------------------------------------------------------------------
// Diff / reporting
// ---------------------------------------------------------------------------

function diffFixes(before: StyleSummary, rules: StyleSummary): string[] {
  const fixes: string[] = [];
  if (rules.fontFamily && before.fontFamily !== rules.fontFamily) {
    fixes.push(`Shrift: ${before.fontFamily || "nomaʼlum"} → ${rules.fontFamily}`);
  }
  if (rules.fontSizePt != null && before.fontSizePt !== rules.fontSizePt) {
    fixes.push(`Shrift oʻlchami: ${before.fontSizePt ?? "nomaʼlum"}pt → ${rules.fontSizePt}pt`);
  }
  if (rules.lineSpacing != null && before.lineSpacing !== rules.lineSpacing) {
    fixes.push(`Qatorlar oraligʻi: ${before.lineSpacing ?? "nomaʼlum"} → ${rules.lineSpacing}`);
  }
  if (rules.firstLineIndentCm != null && before.firstLineIndentCm !== rules.firstLineIndentCm) {
    fixes.push(`Abzats chekinishi: ${before.firstLineIndentCm ?? "nomaʼlum"}sm → ${rules.firstLineIndentCm}sm`);
  }
  if (rules.margins) {
    const b = before.margins || {};
    const r = rules.margins;
    const diff =
      b.topCm !== r.topCm || b.bottomCm !== r.bottomCm || b.leftCm !== r.leftCm || b.rightCm !== r.rightCm;
    if (diff) {
      fixes.push(
        `Sahifa chegaralari → chap ${r.leftCm ?? "?"}sm, oʻng ${r.rightCm ?? "?"}sm, yuqori ${r.topCm ?? "?"}sm, past ${r.bottomCm ?? "?"}sm`
      );
    }
  }
  if (rules.pageNumbering && !before.pageNumbering) {
    fixes.push(`Sahifa raqamlash qoʻshildi (${rules.pageNumberLocation === "header" ? "yuqorida" : "pastda"})`);
  }
  return fixes;
}
