import type { ResumeContent } from "@/lib/types";

const EN: Record<string, string> = {"Resumo profissional": "Professional summary", "Competências": "Skills", "Experiência profissional": "Professional experience", "Formação acadêmica": "Education", "Certificações": "Certifications", "Idiomas": "Languages", "Informações adicionais": "Additional information"};

function L(content: ResumeContent, label: string): string {
  return content.language === "en" ? (EN[label] ?? label) : label;
}

/**
 * Preview do currículo em formato compatível com ATS:
 * uma coluna, texto puro, títulos claros, sem gráficos ou ícones.
 */
export function ResumePreview({ content }: { content: ResumeContent }) {
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="mt-5">
      <h2 className="border-b border-neutral-300 pb-1 text-[11px] font-bold uppercase tracking-widest">
        {title}
      </h2>
      <div className="mt-2 space-y-2 text-[13px] leading-relaxed">{children}</div>
    </section>
  );

  return (
    <div className="resume-page mx-auto w-full max-w-[820px] rounded-lg border p-8 shadow-subtle print:border-0 print:shadow-none">
      <header>
        <h1 className="text-2xl font-bold">{content.fullName || "Seu nome"}</h1>
        {content.headline && <p className="text-sm font-medium">{content.headline}</p>}
        {content.contact && <p className="mt-1 text-xs leading-relaxed">{content.contact}</p>}
      </header>

      {content.summary && (
        <Section title={L(content, "Resumo profissional")}>
          <p>{content.summary}</p>
        </Section>
      )}

      {content.skills.length > 0 && (
        <Section title={L(content, "Competências")}>
          <p>{content.skills.join(" · ")}</p>
        </Section>
      )}

      {content.experiences.length > 0 && (
        <Section title={L(content, "Experiência profissional")}>
          {content.experiences.map((exp) => (
            <div key={exp.id}>
              <p className="font-semibold">
                {exp.role}
                {exp.company ? ` — ${exp.company}` : ""}
              </p>
              <p className="text-xs">{exp.period}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {exp.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {content.education.length > 0 && (
        <Section title={L(content, "Formação acadêmica")}>
          {content.education.map((e) => (
            <p key={e.id}>{e.line}</p>
          ))}
        </Section>
      )}

      {content.certifications.length > 0 && (
        <Section title={L(content, "Certificações")}>
          <ul className="list-disc space-y-0.5 pl-5">
            {content.certifications.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </Section>
      )}

      {content.languages.length > 0 && (
        <Section title={L(content, "Idiomas")}>
          <p>{content.languages.join(" · ")}</p>
        </Section>
      )}

      {content.additional && (
        <Section title={L(content, "Informações adicionais")}>
          <p>{content.additional}</p>
        </Section>
      )}
    </div>
  );
}

/** Exporta o currículo em PDF usando a impressão do navegador. */
export function exportResumePdf(content: ResumeContent, fileName: string) {
  const win = window.open("", "_blank", "width=880,height=1000");
  if (!win) return false;
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const section = (title: string, body: string) =>
    body ? `<h2>${esc(title)}</h2>${body}` : "";

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" />
<title>${esc(fileName)}</title>
<style>
  @page { margin: 18mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 12pt; line-height: 1.45; }
  h1 { font-size: 20pt; margin: 0; }
  h2 { font-size: 10.5pt; text-transform: uppercase; letter-spacing: .12em; border-bottom: 1px solid #999; padding-bottom: 3px; margin: 18px 0 8px; }
  p { margin: 0 0 6px; }
  ul { margin: 4px 0 8px 18px; padding: 0; }
  .meta { font-size: 9.5pt; }
</style></head><body>
<h1>${esc(content.fullName)}</h1>
${content.headline ? `<p><strong>${esc(content.headline)}</strong></p>` : ""}
${content.contact ? `<p class="meta">${esc(content.contact)}</p>` : ""}
${section(L(content, "Resumo profissional"), content.summary ? `<p>${esc(content.summary)}</p>` : "")}
${section(L(content, "Competências"), content.skills.length ? `<p>${esc(content.skills.join(" · "))}</p>` : "")}
${section(
  L(content, "Experiência profissional"),
  content.experiences
    .map(
      (e) =>
        `<p><strong>${esc(e.role)}${e.company ? ` — ${esc(e.company)}` : ""}</strong><br /><span class="meta">${esc(
          e.period,
        )}</span></p><ul>${e.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`,
    )
    .join(""),
)}
${section(L(content, "Formação acadêmica"), content.education.map((e) => `<p>${esc(e.line)}</p>`).join(""))}
${section(
  L(content, "Certificações"),
  content.certifications.length
    ? `<ul>${content.certifications.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>`
    : "",
)}
${section(L(content, "Idiomas"), content.languages.length ? `<p>${esc(content.languages.join(" · "))}</p>` : "")}
${section(L(content, "Informações adicionais"), content.additional ? `<p>${esc(content.additional)}</p>` : "")}
</body></html>`;

  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 350);
  return true;
}
