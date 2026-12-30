import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  downloadResume,
  getTemplate,
  resumeSections,
  RESUME_TEMPLATES,
  type ResumeExportFormat,
  type ResumeTemplate,
  type ResumeTemplateId,
} from "@/lib/resume-export";
import type { ResumeContent } from "@/lib/types";

export { RESUME_TEMPLATES };
export type { ResumeTemplateId };

/**
 * Preview linear (uma coluna, texto puro, títulos claros) — mesmo conteúdo e
 * mesma ordem de seções dos arquivos exportados (PDF/DOCX/TXT/JSON).
 */
export function ResumePreview({
  content,
  template,
}: {
  content: ResumeContent;
  template?: ResumeTemplate;
}) {
  const t = template ?? getTemplate(content.language === "en" ? "international" : "ats");
  const sections = resumeSections(content, t);
  return (
    <div
      className={`resume-page mx-auto w-full max-w-[820px] rounded-lg border bg-white text-neutral-900 shadow-subtle print:border-0 print:shadow-none ${
        t.compact ? "p-6" : "p-8"
      }`}
    >
      <header>
        <h1 className={`${t.compact ? "text-xl" : "text-2xl"} font-bold`}>
          {content.fullName || "Seu nome"}
        </h1>
        {content.headline && <p className="text-sm font-medium">{content.headline}</p>}
        {content.contact && <p className="mt-1 text-xs leading-relaxed">{content.contact}</p>}
      </header>
      {sections.map((section) => (
        <section key={section.key} className={t.compact ? "mt-4" : "mt-5"}>
          <h2 className="border-b border-neutral-300 pb-1 text-[11px] font-bold uppercase tracking-widest">
            {section.title}
          </h2>
          <div
            className={`mt-2 space-y-2 leading-relaxed ${t.compact ? "text-[12.5px]" : "text-[13px]"}`}
          >
            {section.lines.map((line, i) => {
              if (line.kind === "subhead")
                return (
                  <p key={i} className="pt-1 font-semibold">
                    {line.text}
                  </p>
                );
              if (line.kind === "meta")
                return (
                  <p key={i} className="text-xs text-neutral-600">
                    {line.text}
                  </p>
                );
              if (line.kind === "bullet")
                return (
                  <p key={i} className="pl-5 -indent-3">
                    • {line.text}
                  </p>
                );
              return <p key={i}>{line.text}</p>;
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * Exporta PDF direto (download), com texto selecionável gerado no cliente —
 * não abre caixa de impressão nem depende de pop-up.
 */
export function exportResumePdf(
  content: ResumeContent,
  fileName: string,
  template?: ResumeTemplate,
): boolean {
  return downloadResume(content, "pdf", fileName, template);
}

const FORMATS: { id: ResumeExportFormat; label: string; hint: string }[] = [
  { id: "pdf", label: "PDF", hint: "texto selecionável, direto" },
  { id: "docx", label: "DOCX", hint: "editável no Word" },
  { id: "txt", label: "TXT", hint: "texto puro p/ ATS" },
  { id: "json", label: "JSON", hint: "dados estruturados" },
];

/** Botões de exportação direta nos 4 formatos. */
export function ResumeExportButtons({
  content,
  fileName,
  template,
}: {
  content: ResumeContent;
  fileName: string;
  template?: ResumeTemplate;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Exportar currículo">
      {FORMATS.map((f) => (
        <Button
          key={f.id}
          variant={f.id === "pdf" ? "default" : "secondary"}
          size="sm"
          title={f.hint}
          onClick={() => {
            if (downloadResume(content, f.id, fileName, template)) {
              toast.success(`Currículo exportado em ${f.label} (${f.hint}).`);
            } else {
              toast.error("Não foi possível exportar neste navegador.");
            }
          }}
        >
          <Download className="mr-1.5 h-4 w-4" aria-hidden />
          {f.label}
        </Button>
      ))}
    </div>
  );
}

/** Seletor de modelo linear (ordem/rótulos; conteúdo nunca é alterado). */
export function ResumeTemplatePicker({
  value,
  onChange,
}: {
  value: ResumeTemplateId;
  onChange: (id: ResumeTemplateId) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Modelo do currículo">
      {RESUME_TEMPLATES.map((t) => (
        <Button
          key={t.id}
          type="button"
          role="radio"
          aria-checked={value === t.id}
          variant={value === t.id ? "default" : "outline"}
          size="sm"
          title={t.description}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </Button>
      ))}
    </div>
  );
}
