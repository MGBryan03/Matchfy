import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ATSScore } from "@/components/ats-score";
import {
  ResumeExportButtons,
  ResumePreview,
  ResumeTemplatePicker,
  type ResumeTemplateId,
} from "@/components/resume-preview";
import { getTemplate } from "@/lib/resume-export";
import { EmptyState } from "@/components/states";
import { useApp } from "@/lib/store";
import { analyzeAts, buildBaseResume, createResume } from "@/services/ats";

export const Route = createFileRoute("/_app/resume/")({
  head: () => ({
    meta: [
      { title: "Meu currículo — Matchfy" },
      {
        name: "description",
        content: "Currículo base gerado a partir do seu perfil profissional.",
      },
      { property: "og:title", content: "Meu currículo — Matchfy" },
      { property: "og:description", content: "Seu currículo base em formato compatível com ATS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BaseResumePage,
});

function BaseResumePage() {
  const { state, saveResume } = useApp();

  const [templateId, setTemplateId] = useState<ResumeTemplateId>("ats");
  const template = getTemplate(templateId);
  const base = useMemo(() => buildBaseResume(state.profile), [state.profile]);
  const content = useMemo(
    () => ({
      ...base,
      language: templateId === "international" ? ("en" as const) : ("pt" as const),
    }),
    [base, templateId],
  );
  const analysis = useMemo(() => analyzeAts(content), [content]);
  const hasProfile = state.profile.experiences.length > 0 || state.profile.skills.length > 0;

  if (!hasProfile) {
    return (
      <EmptyState
        title="Seu currículo base ainda está vazio"
        description="Adicione experiências e competências no perfil para gerarmos seu currículo."
        action={
          <Button asChild>
            <Link to="/profile">Preencher perfil</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Meu currículo</h1>
          <p className="mt-1 text-muted-foreground">
            Gerado a partir dos dados reais do seu perfil, em formato limpo para leitores ATS.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/import-curriculo">
              <Upload className="mr-2 h-4 w-4" aria-hidden />
              Importar currículo
            </Link>
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              const resume = createResume({ name: "Currículo base", content, mode: templateId });
              saveResume(resume);
              toast.success("Currículo base salvo na sua biblioteca.");
            }}
          >
            Salvar na biblioteca
          </Button>
          <ResumeExportButtons content={content} fileName="curriculo-base" template={template} />
        </div>
      </header>

      <div className="space-y-2">
        <ResumeTemplatePicker value={templateId} onChange={setTemplateId} />
        <p className="text-xs text-muted-foreground">
          {template.description} PDF direto com texto selecionável, DOCX editável, TXT e JSON — sem
          caixa de impressão.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <ResumePreview content={content} template={template} />
        <div className="space-y-4">
          <ATSScore analysis={analysis} content={content} />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Adaptar para uma vaga</CardTitle>
              <CardDescription>
                Gere uma versão priorizada para os requisitos de uma vaga específica.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild className="w-full">
                <Link to="/jobs">
                  <Sparkles className="mr-2 h-4 w-4" aria-hidden />
                  Escolher vaga
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
