/**
 * Exportação direta de currículo (fases 16–18) — sem biblioteca nova.
 *
 * - TXT/JSON: texto estruturado gerado a partir do conteúdo real.
 * - DOCX: pacote OOXML válido montado à mão (ZIP "stored" + CRC32).
 * - PDF: PDF 1.4 gerado no cliente com fontes padrão (Helvetica/WinAnsi) e
 *   operadores de texto (Tj) — texto selecionável/pesquisável, NÃO é imagem
 *   nem depende da caixa de impressão do navegador.
 *
 * Todos os modelos são lineares (uma coluna, títulos claros, sem tabelas,
 * gráficos ou ícones) para leitura por ATS. Nenhum dado é inventado ou
 * descartado silenciosamente: o modelo muda ordem/rótulos/tipografia, nunca
 * o conteúdo informado pelo usuário.
 */
import type { ResumeContent } from "./types";

export type ResumeTemplateId = "ats" | "recruiter" | "minimal" | "international";
export type ResumeExportFormat = "pdf" | "docx" | "txt" | "json";
export type ResumeSectionKey =
  | "summary"
  | "skills"
  | "experiences"
  | "education"
  | "certifications"
  | "languages"
  | "additional";

export interface ResumeTemplate {
  id: ResumeTemplateId;
  label: string;
  description: string;
  language: "pt" | "en";
  sectionOrder: ResumeSectionKey[];
  /** Compacto = margens/fonte menores (ainda legível e linear). */
  compact: boolean;
}

export const RESUME_TEMPLATES: ResumeTemplate[] = [
  {
    id: "ats",
    label: "ATS direto",
    description: "Competências logo após o resumo; máxima compatibilidade com triagem automática.",
    language: "pt",
    sectionOrder: [
      "summary",
      "skills",
      "experiences",
      "education",
      "certifications",
      "languages",
      "additional",
    ],
    compact: false,
  },
  {
    id: "recruiter",
    label: "Recrutador",
    description: "Experiência em destaque antes das competências; leitura humana primeiro.",
    language: "pt",
    sectionOrder: [
      "summary",
      "experiences",
      "skills",
      "education",
      "certifications",
      "languages",
      "additional",
    ],
    compact: false,
  },
  {
    id: "minimal",
    label: "Minimalista",
    description: "Mesmo conteúdo, tipografia compacta para currículos longos caberem melhor.",
    language: "pt",
    sectionOrder: [
      "summary",
      "experiences",
      "skills",
      "education",
      "languages",
      "certifications",
      "additional",
    ],
    compact: true,
  },
  {
    id: "international",
    label: "International (EN)",
    description: "Section headings in English; your content is exported exactly as written.",
    language: "en",
    sectionOrder: [
      "summary",
      "skills",
      "experiences",
      "education",
      "certifications",
      "languages",
      "additional",
    ],
    compact: false,
  },
];

export function getTemplate(id?: string | null): ResumeTemplate {
  return RESUME_TEMPLATES.find((t) => t.id === id) ?? RESUME_TEMPLATES[0]!;
}

const SECTION_TITLES: Record<"pt" | "en", Record<ResumeSectionKey, string>> = {
  pt: {
    summary: "Resumo profissional",
    skills: "Competências",
    experiences: "Experiência profissional",
    education: "Formação acadêmica",
    certifications: "Certificações",
    languages: "Idiomas",
    additional: "Informações adicionais",
  },
  en: {
    summary: "Professional summary",
    skills: "Skills",
    experiences: "Professional experience",
    education: "Education",
    certifications: "Certifications",
    languages: "Languages",
    additional: "Additional information",
  },
};

export type ResumeLineKind = "paragraph" | "bullet" | "subhead" | "meta";
export interface ResumeLine {
  kind: ResumeLineKind;
  text: string;
}
export interface ResumeSection {
  key: ResumeSectionKey;
  title: string;
  lines: ResumeLine[];
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Seções não vazias, na ordem do modelo. Fonte única p/ preview/TXT/PDF/DOCX. */
export function resumeSections(
  content: ResumeContent,
  template: ResumeTemplate = getTemplate(content.language === "en" ? "international" : "ats"),
): ResumeSection[] {
  const titles = SECTION_TITLES[template.language];
  const byKey: Record<ResumeSectionKey, ResumeLine[]> = {
    summary: content.summary.trim() ? [{ kind: "paragraph", text: clean(content.summary) }] : [],
    skills: content.skills.filter(Boolean).length
      ? [{ kind: "paragraph", text: content.skills.filter(Boolean).join(" · ") }]
      : [],
    experiences: content.experiences.flatMap((e) => [
      {
        kind: "subhead" as const,
        text: [e.role, e.company].map(clean).filter(Boolean).join(" — ") || "Experiência",
      },
      ...(e.period.trim() ? [{ kind: "meta" as const, text: clean(e.period) }] : []),
      ...e.bullets
        .filter((b) => b.trim())
        .map((b) => ({ kind: "bullet" as const, text: clean(b) })),
    ]),
    education: content.education
      .filter((e) => e.line.trim())
      .map((e) => ({ kind: "paragraph" as const, text: clean(e.line) })),
    certifications: content.certifications
      .filter((c) => c.trim())
      .map((c) => ({ kind: "bullet" as const, text: clean(c) })),
    languages: content.languages.filter(Boolean).length
      ? [{ kind: "paragraph", text: content.languages.filter(Boolean).join(" · ") }]
      : [],
    additional: content.additional.trim()
      ? [{ kind: "paragraph", text: clean(content.additional) }]
      : [],
  };
  return template.sectionOrder
    .filter((key) => byKey[key].length > 0)
    .map((key) => ({ key, title: titles[key], lines: byKey[key] }));
}

/* ------------------------------------------------------------------ TXT */

export function resumeToText(content: ResumeContent, template?: ResumeTemplate): string {
  const t = template ?? getTemplate(content.language === "en" ? "international" : "ats");
  const out: string[] = [];
  if (content.fullName.trim()) out.push(clean(content.fullName));
  if (content.headline.trim()) out.push(clean(content.headline));
  if (content.contact.trim()) out.push(clean(content.contact));
  for (const section of resumeSections(content, t)) {
    out.push("", section.title.toUpperCase());
    for (const line of section.lines) {
      out.push(line.kind === "bullet" ? `- ${line.text}` : line.text);
    }
  }
  return `${out.join("\n")}\n`;
}

/* ----------------------------------------------------------------- JSON */

export const RESUME_JSON_SCHEMA = "matchfy.resume";
export const RESUME_JSON_VERSION = 1;

export function resumeToJson(
  content: ResumeContent,
  template?: ResumeTemplate,
  exportedAt = new Date().toISOString(),
): string {
  return JSON.stringify(
    {
      schema: RESUME_JSON_SCHEMA,
      version: RESUME_JSON_VERSION,
      exportedAt,
      template: (template ?? getTemplate()).id,
      content,
    },
    null,
    2,
  );
}

/** Valida e lê um JSON exportado pelo Matchfy. Lança erro claro se inválido. */
export function parseResumeJson(raw: string): ResumeContent {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("Arquivo JSON inválido.");
  }
  const obj = data as { schema?: unknown; version?: unknown; content?: unknown };
  if (
    obj.schema !== RESUME_JSON_SCHEMA ||
    typeof obj.content !== "object" ||
    obj.content === null
  ) {
    throw new Error("Este JSON não é um currículo exportado pelo Matchfy.");
  }
  const c = obj.content as Partial<ResumeContent>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const strArr = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  return {
    fullName: str(c.fullName),
    headline: str(c.headline),
    contact: str(c.contact),
    summary: str(c.summary),
    skills: strArr(c.skills),
    experiences: Array.isArray(c.experiences)
      ? c.experiences.map((e, i) => {
          const exp = (e ?? {}) as Partial<ResumeContent["experiences"][number]>;
          return {
            id: str(exp.id) || `exp-${i}`,
            company: str(exp.company),
            role: str(exp.role),
            period: str(exp.period),
            bullets: strArr(exp.bullets),
          };
        })
      : [],
    education: Array.isArray(c.education)
      ? c.education.map((e, i) => {
          const ed = (e ?? {}) as Partial<ResumeContent["education"][number]>;
          return { id: str(ed.id) || `edu-${i}`, line: str(ed.line) };
        })
      : [],
    certifications: strArr(c.certifications),
    languages: strArr(c.languages),
    additional: str(c.additional),
    ...(c.language === "en" || c.language === "pt" ? { language: c.language } : {}),
  };
}

/* ----------------------------------------------------------------- DOCX */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** ZIP sem compressão (método stored) — suficiente e válido para DOCX. */
export function zipStored(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const u16 = (v: number) => new Uint8Array([v & 0xff, (v >>> 8) & 0xff]);
  const u32 = (v: number) =>
    new Uint8Array([v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff]);
  const push = (arr: Uint8Array[], ...parts: Uint8Array[]) => {
    for (const p of parts) arr.push(p);
  };

  for (const file of files) {
    const name = enc.encode(file.name);
    const crc = crc32(file.data);
    const local = [
      u32(0x04034b50),
      u16(20),
      u16(0x0800),
      u16(0),
      u16(0),
      u16(0x21),
      u32(crc),
      u32(file.data.length),
      u32(file.data.length),
      u16(name.length),
      u16(0),
      name,
    ];
    const localSize = local.reduce((a, p) => a + p.length, 0);
    push(chunks, ...local, file.data);
    push(
      central,
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0x0800),
      u16(0),
      u16(0),
      u16(0x21),
      u32(crc),
      u32(file.data.length),
      u32(file.data.length),
      u16(name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      name,
    );
    offset += localSize + file.data.length;
  }
  const centralSize = central.reduce((a, p) => a + p.length, 0);
  push(
    chunks,
    ...central,
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralSize),
    u32(offset),
    u16(0),
  );
  const total = chunks.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of chunks) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

const xmlEsc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function docxParagraph(
  text: string,
  opts: {
    size: number;
    bold?: boolean;
    caps?: boolean;
    spaceBefore?: number;
    spaceAfter?: number;
    indent?: number;
    border?: boolean;
  },
): string {
  const rPr = [
    opts.bold ? "<w:b/>" : "",
    opts.caps ? "<w:caps/>" : "",
    `<w:sz w:val="${opts.size * 2}"/>`,
    `<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>`,
  ].join("");
  const pPr = [
    opts.spaceBefore ? `<w:spacing w:before="${opts.spaceBefore}"/>` : "",
    `<w:spacing w:after="${opts.spaceAfter ?? 60}" w:line="276" w:lineRule="auto"/>`,
    opts.indent ? `<w:ind w:left="${opts.indent}" w:hanging="180"/>` : "",
    opts.border
      ? `<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="999999"/></w:pBdr>`
      : "",
  ].join("");
  return `<w:p><w:pPr>${pPr}</w:pPr><w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r></w:p>`;
}

export function resumeToDocx(content: ResumeContent, template?: ResumeTemplate): Uint8Array {
  const t = template ?? getTemplate(content.language === "en" ? "international" : "ats");
  const body: string[] = [];
  if (content.fullName.trim())
    body.push(docxParagraph(clean(content.fullName), { size: 20, bold: true, spaceAfter: 40 }));
  if (content.headline.trim())
    body.push(docxParagraph(clean(content.headline), { size: 11, bold: true, spaceAfter: 40 }));
  if (content.contact.trim())
    body.push(docxParagraph(clean(content.contact), { size: 9.5, spaceAfter: 120 }));
  for (const section of resumeSections(content, t)) {
    body.push(
      docxParagraph(section.title, {
        size: 10.5,
        bold: true,
        caps: true,
        spaceBefore: 220,
        spaceAfter: 100,
        border: true,
      }),
    );
    for (const line of section.lines) {
      if (line.kind === "subhead")
        body.push(
          docxParagraph(line.text, { size: 11, bold: true, spaceBefore: 120, spaceAfter: 20 }),
        );
      else if (line.kind === "meta")
        body.push(docxParagraph(line.text, { size: 9.5, spaceAfter: 40 }));
      else if (line.kind === "bullet")
        body.push(docxParagraph(`• ${line.text}`, { size: 10.5, indent: 360, spaceAfter: 30 }));
      else body.push(docxParagraph(line.text, { size: 10.5, spaceAfter: 60 }));
    }
  }
  const documentXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>` +
    body.join("") +
    `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1020" w:right="1020" w:bottom="1020" w:left="1020"/></w:sectPr>` +
    `</w:body></w:document>`;
  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
    `</Types>`;
  const rels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
    `</Relationships>`;
  const core =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">` +
    `<dc:title>${xmlEsc(clean(content.fullName) || "Currículo")}</dc:title><dc:creator>Matchfy</dc:creator></cp:coreProperties>`;
  const enc = new TextEncoder();
  return zipStored([
    { name: "[Content_Types].xml", data: enc.encode(contentTypes) },
    { name: "_rels/.rels", data: enc.encode(rels) },
    { name: "word/document.xml", data: enc.encode(documentXml) },
    { name: "docProps/core.xml", data: enc.encode(core) },
  ]);
}

/* ------------------------------------------------------------------ PDF */

/** Mapa p/ WinAnsi (CP1252) dos caracteres tipográficos mais comuns. */
const WINANSI_EXTRA: Record<string, number> = {
  "€": 0x80,
  "‚": 0x82,
  "„": 0x84,
  "…": 0x85,
  "†": 0x86,
  "‡": 0x87,
  ˆ: 0x88,
  "‰": 0x89,
  Š: 0x8a,
  "‹": 0x8b,
  Œ: 0x8c,
  Ž: 0x8e,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
  "˜": 0x98,
  "™": 0x99,
  š: 0x9a,
  "›": 0x9b,
  œ: 0x9c,
  ž: 0x9e,
  Ÿ: 0x9f,
};

function winAnsiBytes(text: string): Uint8Array {
  const bytes: number[] = [];
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 63;
    if (
      code < 0x100 &&
      code !== 0x81 &&
      code !== 0x8d &&
      code !== 0x8f &&
      code !== 0x90 &&
      code !== 0x9d
    ) {
      bytes.push(code);
    } else if (WINANSI_EXTRA[ch] !== undefined) {
      bytes.push(WINANSI_EXTRA[ch]);
    } else {
      // Sem glifo WinAnsi (ex.: emoji): substitui em vez de corromper o PDF.
      bytes.push(0x3f);
    }
  }
  return new Uint8Array(bytes);
}

function pdfEscape(text: string): string {
  let out = "";
  for (const b of winAnsiBytes(text)) {
    const ch = String.fromCharCode(b);
    out += ch === "(" || ch === ")" || ch === "\\" ? `\\${ch}` : ch;
  }
  return out;
}

/** Largura aproximada Helvetica (em frações do tamanho da fonte). */
function charWidth(ch: string): number {
  if ("ilj.,:;|'! ".includes(ch)) return 0.28;
  if ("mwMW".includes(ch)) return 0.86;
  if (ch >= "A" && ch <= "Z") return 0.67;
  if (ch >= "0" && ch <= "9") return 0.556;
  if ("-–—/()".includes(ch)) return 0.36;
  return 0.5;
}

export function wrapText(text: string, fontSize: number, maxWidth: number): string[] {
  const width = (s: string) => [...s].reduce((a, ch) => a + charWidth(ch) * fontSize, 0);
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    // Palavra maior que a linha (URL/e-mail): quebra por caractere.
    if (width(word) > maxWidth) {
      if (current) lines.push(current);
      let chunk = "";
      for (const ch of word) {
        if (width(chunk + ch) > maxWidth && chunk) {
          lines.push(chunk);
          chunk = ch;
        } else chunk += ch;
      }
      current = chunk;
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (width(candidate) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else current = candidate;
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

interface PdfLine {
  text: string;
  size: number;
  bold: boolean;
  indent: number;
  spaceBefore: number;
  rule?: boolean;
}

/**
 * PDF A4 com texto real (selecionável), paginação automática e metadados.
 * Fontes padrão do PDF — nenhum arquivo de fonte embutido, abre em qualquer leitor.
 */
export function resumeToPdf(content: ResumeContent, template?: ResumeTemplate): Uint8Array {
  const t = template ?? getTemplate(content.language === "en" ? "international" : "ats");
  const margin = t.compact ? 40 : 48;
  const pageW = 595.28;
  const pageH = 841.89;
  const textW = pageW - margin * 2;
  const body = t.compact ? 10 : 10.5;

  const lines: PdfLine[] = [];
  const pushWrapped = (
    text: string,
    size: number,
    bold: boolean,
    indent: number,
    spaceBefore: number,
  ) => {
    wrapText(text, size, textW - indent).forEach((part, i) =>
      lines.push({ text: part, size, bold, indent, spaceBefore: i === 0 ? spaceBefore : 0 }),
    );
  };
  if (content.fullName.trim()) pushWrapped(clean(content.fullName), 20, true, 0, 0);
  if (content.headline.trim()) pushWrapped(clean(content.headline), 11, true, 0, 4);
  if (content.contact.trim()) pushWrapped(clean(content.contact), 9.5, false, 0, 3);
  for (const section of resumeSections(content, t)) {
    lines.push({
      text: section.title.toUpperCase(),
      size: 10.5,
      bold: true,
      indent: 0,
      spaceBefore: 16,
      rule: true,
    });
    for (const line of section.lines) {
      if (line.kind === "subhead") pushWrapped(line.text, 11, true, 0, 9);
      else if (line.kind === "meta") pushWrapped(line.text, 9.5, false, 0, 1);
      else if (line.kind === "bullet") {
        const parts = wrapText(line.text, body, textW - 16);
        parts.forEach((part, i) =>
          lines.push({
            text: i === 0 ? `• ${part}` : part,
            size: body,
            bold: false,
            indent: i === 0 ? 2 : 16,
            spaceBefore: i === 0 ? 2 : 0,
          }),
        );
      } else pushWrapped(line.text, body, false, 0, 3);
    }
  }

  // Paginação
  const pages: string[] = [];
  let ops: string[] = [];
  let y = pageH - margin;
  const newPage = () => {
    pages.push(ops.join("\n"));
    ops = [];
    y = pageH - margin;
  };
  for (const line of lines) {
    const leading = line.size * 1.38;
    if (y - line.spaceBefore - leading < margin) newPage();
    y -= line.spaceBefore + leading;
    ops.push(
      `BT /${line.bold ? "F2" : "F1"} ${line.size} Tf ${margin + line.indent} ${y.toFixed(2)} Td (${pdfEscape(line.text)}) Tj ET`,
    );
    if (line.rule) {
      const ruleY = (y - 4).toFixed(2);
      ops.push(`0.6 w 0.55 G ${margin} ${ruleY} m ${pageW - margin} ${ruleY} l S 0 G`);
      y -= 6;
    }
  }
  pages.push(ops.join("\n"));

  // Montagem dos objetos com xref por offset de byte.
  const objects: string[] = [];
  const pageObjNums = pages.map((_, i) => 5 + i * 2);
  objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  objects[2] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`;
  objects[4] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`;
  pages.forEach((stream, i) => {
    const pageNum = 5 + i * 2;
    const streamBytes = winAnsiBytes(stream);
    objects[pageNum] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageNum + 1} 0 R >>`;
    objects[pageNum + 1] = `<< /Length ${streamBytes.length} >>\nstream\n${stream}\nendstream`;
  });
  const infoNum = 5 + pages.length * 2;
  objects[infoNum] =
    `<< /Title (${pdfEscape(clean(content.fullName) || "Currículo")}) /Creator (Matchfy) /Producer (Matchfy) >>`;

  const chunks: Uint8Array[] = [];
  let length = 0;
  const add = (s: string) => {
    const bytes = winAnsiBytes(s);
    chunks.push(bytes);
    length += bytes.length;
  };
  add("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  const offsets: number[] = [];
  for (let n = 1; n <= infoNum; n++) {
    offsets[n] = length;
    add(`${n} 0 obj\n${objects[n]}\nendobj\n`);
  }
  const xrefAt = length;
  add(`xref\n0 ${infoNum + 1}\n0000000000 65535 f \n`);
  for (let n = 1; n <= infoNum; n++) {
    add(`${String(offsets[n]).padStart(10, "0")} 00000 n \n`);
  }
  add(
    `trailer\n<< /Size ${infoNum + 1} /Root 1 0 R /Info ${infoNum} 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`,
  );
  const out = new Uint8Array(length);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

/* -------------------------------------------------------------- download */

export function sanitizeFileName(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 80);
  return base || "curriculo";
}

export function resumeExportBlob(
  content: ResumeContent,
  format: ResumeExportFormat,
  template?: ResumeTemplate,
): { blob: Blob; extension: string } {
  switch (format) {
    case "pdf":
      return {
        blob: new Blob([resumeToPdf(content, template) as BlobPart], { type: "application/pdf" }),
        extension: "pdf",
      };
    case "docx":
      return {
        blob: new Blob([resumeToDocx(content, template) as BlobPart], {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        }),
        extension: "docx",
      };
    case "json":
      return {
        blob: new Blob([resumeToJson(content, template)], { type: "application/json" }),
        extension: "json",
      };
    default:
      return {
        blob: new Blob([resumeToText(content, template)], { type: "text/plain;charset=utf-8" }),
        extension: "txt",
      };
  }
}

/** Download direto no navegador. Retorna false fora do browser. */
export function downloadResume(
  content: ResumeContent,
  format: ResumeExportFormat,
  fileName: string,
  template?: ResumeTemplate,
): boolean {
  if (typeof document === "undefined" || typeof URL.createObjectURL !== "function") return false;
  const { blob, extension } = resumeExportBlob(content, format, template);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${sanitizeFileName(fileName)}.${extension}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
