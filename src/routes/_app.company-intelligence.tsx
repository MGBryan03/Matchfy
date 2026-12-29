import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Building2, Loader2, Search, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ResumeSelect, PROFILE_SOURCE, useResumeSource } from "@/components/ats-pickers";
import { ProStrategy, StrategyChecklist } from "@/components/pro-strategy";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useCareerData } from "@/lib/career-data";
import { useJobsData } from "@/lib/jobs";
import { useStrategies } from "@/lib/strategies";
import { companyJobFits, type Strategy } from "@/lib/stage5";
import { calculateMatch } from "@/services/matching";
import { analyzeAtsAdvanced, prioritizeForJob } from "@/services/ats-advanced";
import { generateCareerStrategy } from "@/lib/stage5.functions";

export const Route = createFileRoute("/_app/company-intelligence")({
  head: () => ({
    meta: [
      { title: "Company Intelligence — Matchfy" },
      {
        name: "description",
        content:
          "Prepare seu currículo, perfil e entrevista para uma empresa com base nas vagas disponíveis.",
      },
      { property: "og:title", content: "Company Intelligence — Matchfy" },
      { property: "og:description", content: "Preparação estratégica para sua próxima empresa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CompanyPage,
});
function CompanyPage() {
  const career = useCareerData();
  const { getCompany, isLoading } = useJobsData();
  const saved = useStrategies("company");
  const generate = useServerFn(generateCareerStrategy);
  const [query, setQuery] = useState("");
  const [resumeId, setResumeId] = useState(PROFILE_SOURCE);
  const source = useResumeSource(resumeId);
  const [active, setActive] = useState<Strategy | null>(null);
  const [busy, setBusy] = useState(false);
  const matches = career.jobs.filter((j) => companyJobFits(getCompany(j.companyId).name, query));
  async function prepare() {
    const job = matches
      .map((j) => ({ job: j, score: calculateMatch(career.state.profile, j).score }))
      .sort((a, b) => b.score - a.score)[0]?.job;
    if (!job || !source) return;
    const company = getCompany(job.companyId).name;
    const analysis = analyzeAtsAdvanced(source.content, job);
    const content = prioritizeForJob(source.content, job);
    const match = calculateMatch(career.state.profile, job);
    const relevant = content.experiences
      .slice(0, 3)
      .map((e) => `${e.role} — ${e.company}${e.bullets[0] ? `: ${e.bullets[0]}` : ""}`);
    setBusy(true);
    try {
      const draft = await saved.save(company, {
        company,
        job,
        sourceResumeId: source.resumeId,
        match: match.score,
        skills: analysis.keywords
          .filter((k) => k.status === "present")
          .map((k) => k.term)
          .slice(0, 8),
        missing: analysis.suggestedSkills,
        relevant,
        analysis,
        recommendations: analysis.issues.map((i) => i.recommendation),
        checklist: [
          {
            id: "summary",
            section: "Currículo",
            text: "Personalizar o resumo com competências reais alinhadas às vagas desta empresa.",
            done: false,
          },
          ...relevant
            .slice(0, 2)
            .map((text, i) => ({
              id: `exp${i}`,
              section: "Currículo",
              text: `Destacar ${text}`,
              done: false,
            })),
          {
            id: "example",
            section: "Entrevista",
            text: "Preparar um exemplo real no formato situação, tarefa, ação e resultado.",
            done: false,
          },
          ...analysis.suggestedSkills
            .slice(0, 2)
            .map((s, i) => ({
              id: `skill${i}`,
              section: "Entrevista",
              text: `Revisar ${s}; não declarar domínio sem experiência.`,
              done: false,
            })),
          {
            id: "profile",
            section: "Perfil",
            text: source.content.contact
              ? "Conferir informações de contato e links profissionais."
              : "Completar os contatos do perfil.",
            done: false,
          },
        ],
      });
      setActive(draft);
      toast.success("Preparação salva.");
    } catch {
      toast.error("Não foi possível salvar a preparação.");
    } finally {
      setBusy(false);
    }
  }
  async function ai() {
    if (!active) return;
    setBusy(true);
    try {
      const result = await generate({
        data: {
          kind: "company",
          facts: JSON.stringify({
            strategy: active.data,
            careerScore: career.score,
            roadmap: career.roadmap,
          }),
        },
      });
      if (!result.ok) throw new Error(result.error);
      const parsed = z.object({ text: z.string().min(1) }).parse(JSON.parse(result.output));
      setActive(
        await saved.save(active.title, { ...active.data, preparation: parsed.text }, active.id),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar a preparação.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-3xl font-bold">
          <Building2 className="h-7 w-7 shrink-0 text-primary" />
          Company Intelligence
        </h1>
        <p className="mt-2 text-muted-foreground">
          Prepare-se estrategicamente para a empresa onde você quer trabalhar.
        </p>
      </header>
      <ProStrategy
        feature="COMPANY_INTELLIGENCE"
        benefits={[
          "Competências e experiências relevantes para a empresa",
          "Checklist de currículo, entrevista e perfil",
          "Preparação personalizada conectada ao seu roadmap",
        ]}
      >
        <section className="space-y-4 border-y py-6">
          <label className="block space-y-2 text-sm font-medium">
            Empresa
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Pesquisar empresa"
              />
            </div>
          </label>
          <ResumeSelect value={resumeId} onChange={setResumeId} />
          {isLoading ? (
            <LoadingState rows={1} />
          ) : (
            query && (
              <p className="text-sm text-muted-foreground">
                {matches.length} vagas disponíveis para esta pesquisa.
              </p>
            )
          )}
          <Button disabled={busy || !matches.length || !source} onClick={() => void prepare()}>
            {busy ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Building2 className="mr-2 h-4 w-4" />
            )}
            Preparar-me para esta empresa
          </Button>
          {query && !matches.length && !isLoading && (
            <EmptyState
              title="Nenhuma vaga desta empresa disponível"
              description="Tente outro nome ou importe uma vaga para analisar os requisitos."
              action={
                <Button asChild variant="outline">
                  <Link to="/jobs/import">Analisar vaga</Link>
                </Button>
              }
            />
          )}
        </section>
        {active && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold">{active.title}</h2>
              <Badge variant="secondary">{active.data.match}% match com a vaga selecionada</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Análise baseada em {active.data.job?.title} e no currículo escolhido, não em dados
              internos da empresa.
            </p>
            <div className="grid gap-6 md:grid-cols-2">
              {[
                ["Perfil profissional relevante", active.data.relevant],
                ["Skills importantes", active.data.skills],
                ["Competências a desenvolver", active.data.missing],
                ["Pontos do currículo a destacar", active.data.recommendations],
              ].map(([title, items]) => (
                <section key={String(title)} className="space-y-2 border-t pt-4">
                  <h3 className="font-semibold">{String(title)}</h3>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {Array.isArray(items) && items.length ? (
                      items.map((i) => <li key={i}>{i}</li>)
                    ) : (
                      <li>Sem evidências suficientes no currículo selecionado.</li>
                    )}
                  </ul>
                </section>
              ))}
            </div>
            <section className="space-y-4 border-y py-5">
              <h3 className="text-lg font-semibold">Preparação recomendada</h3>
              {active.data.preparation && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                  {active.data.preparation}
                </p>
              )}
              <Button variant="outline" disabled={busy} onClick={() => void ai()}>
                <Sparkles className="mr-2 h-4 w-4" />
                {busy ? "Preparando…" : "Gerar estratégia com IA"}
              </Button>
              <Button asChild variant="ghost">
                <Link to="/interview-simulator" search={{ jobId: active.data.job?.id }}>
                  Treinar entrevista
                </Link>
              </Button>
            </section>
            <StrategyChecklist
              disabled={busy}
              items={active.data.checklist ?? []}
              onChange={(items) => {
                setBusy(true);
                void saved
                  .save(active.title, { ...active.data, checklist: items }, active.id)
                  .then(setActive)
                  .catch(() => toast.error("Não foi possível salvar o checklist."))
                  .finally(() => setBusy(false));
              }}
            />
          </section>
        )}
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Preparações salvas</h2>
          {saved.isLoading ? (
            <LoadingState />
          ) : saved.isError ? (
            <ErrorState onRetry={() => void saved.refetch()} />
          ) : !saved.data?.length ? (
            <EmptyState
              title="Sua próxima empresa começa aqui"
              description="Pesquise uma empresa com vagas disponíveis para criar sua preparação."
            />
          ) : (
            saved.data.map((s) => (
              <article
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
              >
                <div>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {s.data.checklist?.filter((i) => i.done).length ?? 0}/
                    {s.data.checklist?.length ?? 0} concluídos
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setActive(s)}>
                    Abrir
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Excluir preparação"
                    onClick={() =>
                      void saved
                        .remove(s.id)
                        .then(() => {
                          if (active?.id === s.id) setActive(null);
                        })
                        .catch(() => toast.error("Não foi possível excluir."))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </article>
            ))
          )}
        </section>
      </ProStrategy>
    </div>
  );
}
