import type { Education, Experience, Language, Skill } from "@/lib/types";

export interface ParsedResume {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  linkedin: string;
  github: string;
  portfolio: string;
  summary: string;
  skills: string[];
  languages: { language: string; level: Language["level"] }[];
  experiences: { company: string; role: string; period: string; description: string }[];
  education: { institution: string; course: string; period: string }[];
  certifications: { name: string; institution: string; date: string }[];
}

const SECTION_HINTS: Record<string, string[]> = {
  summary: ["resumo", "perfil profissional", "objetivo", "sobre mim", "sobre", "apresentação", "summary"],
  experience: [
    "experiência profissional",
    "experiencia profissional",
    "experiências",
    "experiencias",
    "experiência",
    "experiencia",
    "histórico profissional",
    "atuação profissional",
    "experience",
  ],
  education: [
    "formação acadêmica",
    "formacao academica",
    "formação",
    "formacao",
    "escolaridade",
    "educação",
    "education",
  ],
  skills: [
    "competências",
    "competencias",
    "habilidades",
    "conhecimentos",
    "skills",
    "tecnologias",
    "ferramentas",
  ],
  languages: ["idiomas", "línguas", "linguas", "languages"],
  certifications: ["certificações", "certificacoes", "cursos", "cursos complementares", "certificados"],
};

const MONTHS =
  "jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez|janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro";

const PERIOD_RE = new RegExp(
  `((?:${MONTHS})?\\.?\\s*/?\\s*\\d{4})\\s*(?:-|–|—|até|a|to)\\s*((?:${MONTHS})?\\.?\\s*/?\\s*\\d{4}|atual|presente|momento|hoje|current|present)`,
  "i",
);

const UF =
  "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO";

function normalize(line: string): string {
  return line
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .trim();
}

function detectSection(line: string): string | null {
  const raw = line.trim();
  if (!raw || raw.length > 48) return null;
  const norm = normalize(raw);
  if (!norm) return null;
  for (const [key, hints] of Object.entries(SECTION_HINTS)) {
    for (const hint of hints) {
      if (norm === normalize(hint)) return key;
    }
  }
  return null;
}

function splitSections(text: string): Record<string, string[]> {
  const lines = text.split("\n").map((l) => l.replace(/\s+$/g, ""));
  const sections: Record<string, string[]> = { header: [] };
  let current = "header";
  for (const line of lines) {
    const section = detectSection(line);
    if (section) {
      current = section;
      sections[current] ??= [];
      continue;
    }
    (sections[current] ??= []).push(line);
  }
  return sections;
}

function firstMatch(text: string, re: RegExp): string {
  return text.match(re)?.[0]?.trim() ?? "";
}

function guessName(headerLines: string[], email: string): string {
  for (const line of headerLines.slice(0, 8)) {
    const value = line.trim();
    if (!value || value.length > 60) continue;
    if (/[@\d]/.test(value)) continue;
    const words = value.split(/\s+/);
    if (words.length < 2 || words.length > 6) continue;
    if (!/^[A-Za-zÀ-ÿ'´`\-.\s]+$/.test(value)) continue;
    return value.replace(/\s+/g, " ");
  }
  if (email) {
    const local = email.split("@")[0] ?? "";
    return local
      .replace(/[._\-\d]+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return "";
}

function guessHeadline(headerLines: string[], name: string): string {
  for (const line of headerLines.slice(0, 10)) {
    const value = line.trim();
    if (!value || value === name) continue;
    if (/[@]/.test(value)) continue;
    if (value.length < 5 || value.length > 80) continue;
    if (/^\+?\d/.test(value)) continue;
    return value;
  }
  return "";
}

function parseListItems(lines: string[]): string[] {
  const joined = lines.join("\n");
  return joined
    .split(/[\n•;,|·]|\s\u2022\s/)
    .map((item) => item.replace(/^[-–—*\s]+/, "").trim())
    .filter((item) => item.length > 1 && item.length <= 48)
    .slice(0, 40);
}

function parseLanguageLevel(text: string): Language["level"] {
  const n = normalize(text);
  if (/nativ/.test(n)) return "Nativo";
  if (/fluen|c2|c1|avancado pleno/.test(n)) return "Fluente";
  if (/avancad|b2/.test(n)) return "Avançado";
  if (/intermediari|b1/.test(n)) return "Intermediário";
  return "Básico";
}

function chunkEntries(lines: string[]): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (!line.trim()) {
      if (current.length) chunks.push(current);
      current = [];
      continue;
    }
    if (current.length && PERIOD_RE.test(line) && current.some((l) => PERIOD_RE.test(l))) {
      // As linhas imediatamente anteriores costumam ser o cargo/empresa da nova entrada.
      const lastPeriodIdx = current.map((l) => PERIOD_RE.test(l)).lastIndexOf(true);
      const tail = current.slice(lastPeriodIdx + 1);
      const carry = tail.length > 2 ? tail.slice(-2) : [];
      const kept = carry.length ? current.slice(0, current.length - carry.length) : current;
      chunks.push(kept);
      current = [...carry, line];
      continue;
    }
    current.push(line);
  }
  if (current.length) chunks.push(current);
  return chunks.filter((c) => c.join(" ").trim().length > 3);
}

export function parseResumeText(text: string): ParsedResume {
  const clean = text.replace(/\r/g, "");
  const sections = splitSections(clean);
  const header = sections["header"] ?? [];
  const headerText = header.join("\n");

  const email = firstMatch(clean, /[\w.+-]+@[\w-]+\.[\w.]{2,}/);
  const phone = firstMatch(clean, /(\+?55\s*)?\(?\d{2}\)?\s?9?\d{4}[-\s.]?\d{4}/);
  const linkedin = firstMatch(clean, /(https?:\/\/)?(www\.)?linkedin\.com\/[\w\-/%.]+/i);
  const github = firstMatch(clean, /(https?:\/\/)?(www\.)?github\.com\/[\w\-/%.]+/i);
  const portfolio = firstMatch(
    clean.replace(linkedin, "").replace(github, ""),
    /https?:\/\/[\w.-]+\.[a-z]{2,}(\/[\w\-/%.]*)?/i,
  );

  const cityMatch = clean.match(new RegExp(`([A-ZÀ-Ý][\\wÀ-ÿ'´\\s]{2,30})[,\\s\\-/]+(${UF})\\b`));
  const city = cityMatch?.[1]?.trim() ?? "";
  const state = cityMatch?.[2] ?? "";

  const fullName = guessName(header, email);
  const headline = guessHeadline(
    header.filter((l) => !l.includes(email) && !l.includes(phone)),
    fullName,
  );

  const summary = (sections["summary"] ?? [])
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 900);

  const skills = parseListItems(sections["skills"] ?? []);

  const languages = parseListItems(sections["languages"] ?? [])
    .map((item) => {
      const [langPart, levelPart] = item.split(/[-–—:(]/);
      const language = (langPart ?? "").trim();
      if (!language) return null;
      return { language, level: parseLanguageLevel(levelPart ?? item) };
    })
    .filter((v): v is { language: string; level: Language["level"] } => Boolean(v))
    .slice(0, 10);

  const experiences = chunkEntries(sections["experience"] ?? [])
    .map((chunk) => {
      const periodLineIndex = chunk.findIndex((l) => PERIOD_RE.test(l));
      const period = periodLineIndex >= 0 ? (chunk[periodLineIndex]?.match(PERIOD_RE)?.[0] ?? "") : "";
      const titleLines = chunk
        .map((l) => l.replace(PERIOD_RE, "").replace(/^[-–—*•\s]+/, "").trim())
        .filter(Boolean);
      const role = titleLines[0] ?? "";
      const company = (titleLines[1] ?? "").slice(0, 80);
      const description = titleLines.slice(2).join("\n").slice(0, 1200);
      if (!role) return null;
      return { role: role.slice(0, 90), company, period, description };
    })
    .filter((v): v is NonNullable<typeof v> => Boolean(v))
    .slice(0, 12);

  const education = chunkEntries(sections["education"] ?? [])
    .map((chunk) => {
      const period = chunk.map((l) => l.match(PERIOD_RE)?.[0]).find(Boolean) ?? "";
      const lines = chunk
        .map((l) => l.replace(PERIOD_RE, "").replace(/^[-–—*•\s]+/, "").trim())
        .filter(Boolean);
      const course = lines[0] ?? "";
      const institution = lines[1] ?? "";
      if (!course) return null;
      return { course: course.slice(0, 90), institution: institution.slice(0, 90), period };
    })
    .filter((v): v is NonNullable<typeof v> => Boolean(v))
    .slice(0, 8);

  const certifications = (sections["certifications"] ?? [])
    .map((l) => l.replace(/^[-–—*•\s]+/, "").trim())
    .filter((l) => l.length > 2)
    .map((line) => {
      const date = line.match(/(19|20)\d{2}/)?.[0] ?? "";
      const [name, institution] = line.replace(date, "").split(/[-–—|:]/);
      return {
        name: (name ?? line).trim().slice(0, 90),
        institution: (institution ?? "").trim().slice(0, 90),
        date,
      };
    })
    .filter((c) => c.name)
    .slice(0, 10);

  return {
    fullName,
    headline: headline || (headerText.includes("|") ? "" : ""),
    email,
    phone,
    city,
    state,
    linkedin,
    github,
    portfolio: portfolio && portfolio !== linkedin && portfolio !== github ? portfolio : "",
    summary,
    skills,
    languages,
    experiences,
    education,
    certifications,
  };
}

let counter = 0;
function id(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

function splitPeriod(period: string): { start: string; end: string; current: boolean } {
  const parts = period.split(/-|–|—|até|\ba\b|to/i).map((p) => p.trim());
  const start = parts[0] ?? "";
  const rawEnd = parts[1] ?? "";
  const current = /atual|presente|hoje|momento|current|present/i.test(rawEnd);
  return { start, end: current ? "" : rawEnd, current };
}

export function toExperiences(parsed: ParsedResume): Experience[] {
  return parsed.experiences.map((exp) => {
    const { start, end, current } = splitPeriod(exp.period);
    return {
      id: id("exp"),
      company: exp.company,
      role: exp.role,
      location: "",
      startDate: start,
      endDate: end,
      current,
      description: exp.description,
      responsibilities: "",
      achievements: "",
    };
  });
}

export function toEducation(parsed: ParsedResume): Education[] {
  return parsed.education.map((edu) => {
    const { start, end, current } = splitPeriod(edu.period);
    return {
      id: id("edu"),
      institution: edu.institution,
      course: edu.course,
      degree: "",
      startDate: start,
      endDate: end,
      current,
    };
  });
}

export function toSkills(parsed: ParsedResume): Skill[] {
  return parsed.skills.map((name) => ({
    id: id("skill"),
    name,
    category: "Hard skill" as const,
    level: "Intermediário" as const,
  }));
}
