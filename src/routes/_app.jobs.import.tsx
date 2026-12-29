import { useSubscription } from "@/lib/subscription";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Link2, Loader2, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MatchBreakdown } from "@/components/match-breakdown";
import { MatchScore } from "@/components/match-score";
import { useApp } from "@/lib/store";
import { fetchJobPage } from "@/lib/job-fetch.functions";
import { parseJobPosting, type ParsedJob } from "@/services/job-parser";
import { buildBaseResume, createResume, generateAtsResume } from "@/services/ats";

export const Route = createFileRoute("/_app/jobs/import")({
  head: () => ({
    meta: [
      { title: "Importar vaga por link — Matchfy" },
      {
        name: "description",
        content:
          "Cole o link ou o texto de uma vaga de qualquer área e gere um currículo ATS adaptado a ela.",
      },
      { property: "og:title", content: "Importar vaga por link — Matchfy" },
      {
        property: "og:description",
        content: "Leitura automática do anúncio, análise de compatibilidade e currículo ATS.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ImportJobPage,
});

function ImportJobPage() {
  const { state, saveResume } = useApp();
  const navigate = useNavigate();
  const { remaining, consume, promptUpgrade } = useSubscription();
  const readPage = useServerFn(fetchJobPage);

  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [titleOverride, setTitleOverride] = useState("");
  const [companyOverride, setCompanyOverride] = useState("");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [parsed, setParsed] = useState<ParsedJob | null>(null);

  const analysis = parsed
    ? generateAtsResume(state.profile, parsed.job, buildBaseResume(state.profile))
    : null;

  function analyzeText(raw: string, pageTitle?: string, sourceUrl?: string) {
    if (raw.trim().length < 80) {
      toast.error("Cole um texto de vaga um pouco mais completo.");
      return;
    }
    if (remaining("analyses") <= 0) {
      toast.error("Você usou todas as análises de vagas deste mês.");
      promptUpgrade("JOB_ANALYSIS");
      return;
    }
    const result = parseJobPosting({
      text: raw,
      url: sourceUrl ?? "",
      pageTitle: pageTitle ?? "",
      titleOverride,
      companyOverride,
    });
    void consume("analyses", { title: result.job.title, url: sourceUrl ?? "" });
    setParsed(result);
    setText(raw);
    toast.success("Vaga interpretada. Revise os dados extraídos.");
  }

  async function handleFetchUrl() {
    if (!/^https?:\/\//i.test(url.trim())) {
      toast.error("Informe um link completo, começando com https://");
      return;
    }
    setLoading(true);
    try {
      const res = await readPage({ data: { url: url.trim() } });
      if (!res.ok) {
        toast.error(res.error || "Não foi possível ler o link.");
        return;
      }
      analyzeText(res.text, "title" in res ? res.title : "", url.trim());
    } catch {
      toast.error("Falha ao acessar o link. Cole o texto da vaga na outra aba.");
    } finally {
      setLoading(false);
    }
  }

  function handleGenerate() {
    if (!parsed || !analysis) return;
    setGenerating(true);
    const resume = createResume({
      name: `${parsed.job.title} — ${parsed.companyName}`,
      content: analysis.content,
      job: parsed.job,
      companyName: parsed.companyName,
    });
    saveResume(resume);
    toast.success("Currículo ATS gerado a partir da vaga importada.");
    void navigate({ to: "/resume/$resumeId/edit", params: { resumeId: resume.id } });
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Importar vaga por link</h1>
        <p className="mt-1 text-muted-foreground">
          Cole o link do anúncio ou o texto completo da vaga — de qualquer área — e geramos a
          análise de compatibilidade e um currículo ATS adaptado.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Fonte da vaga</CardTitle>
              <CardDescription>
                Alguns sites exigem login e bloqueiam a leitura automática. Nesse caso, use a aba
                “Colar texto”.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="link">
                <TabsList>
                  <TabsTrigger value="link">Link da vaga</TabsTrigger>
                  <TabsTrigger value="text">Colar texto</TabsTrigger>
                </TabsList>

                <TabsContent value="link" className="space-y-3 pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="job-url">URL do anúncio</Label>
                    <Input
                      id="job-url"
                      inputMode="url"
                      placeholder="https://empresa.com/vagas/analista-financeiro"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                    />
                  </div>
                  <Button onClick={() => void handleFetchUrl()} disabled={loading}>
                    {loading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <Link2 className="mr-2 h-4 w-4" aria-hidden />
                    )}
                    {loading ? "Lendo a vaga..." : "Ler vaga do link"}
                  </Button>
                </TabsContent>

                <TabsContent value="text" className="space-y-3 pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="job-text">Descrição da vaga</Label>
                    <Textarea
                      id="job-text"
                      rows={12}
                      placeholder="Cole aqui a descrição completa: responsabilidades, requisitos, diferenciais, local e modalidade."
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                  </div>
                  <Button onClick={() => analyzeText(text)}>
                    <Wand2 className="mr-2 h-4 w-4" aria-hidden />
                    Interpretar vaga
                  </Button>
                </TabsContent>
              </Tabs>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="job-title">Título da vaga (opcional)</Label>
                  <Input
                    id="job-title"
                    placeholder="Ex.: Enfermeiro(a) Assistencial"
                    value={titleOverride}
                    onChange={(e) => setTitleOverride(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="job-company">Empresa (opcional)</Label>
                  <Input
                    id="job-company"
                    placeholder="Ex.: Rede Vitalis"
                    value={companyOverride}
                    onChange={(e) => setCompanyOverride(e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {parsed && analysis ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{parsed.job.title}</CardTitle>
                <CardDescription>
                  {parsed.companyName} · Confiança da leitura: {parsed.confidence}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">{parsed.job.area}</Badge>
                  <Badge variant="secondary">{parsed.job.workModel}</Badge>
                  <Badge variant="secondary">{parsed.job.seniority}</Badge>
                  <Badge variant="outline">{parsed.job.location}</Badge>
                </div>

                <section>
                  <h2 className="mb-2 text-sm font-semibold">Requisitos identificados</h2>
                  <ul className="space-y-1 text-sm text-muted-foreground">
                    {parsed.job.requirements.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                </section>

                {parsed.job.desirableRequirements.length > 0 ? (
                  <section>
                    <h2 className="mb-2 text-sm font-semibold">Diferenciais</h2>
                    <ul className="space-y-1 text-sm text-muted-foreground">
                      {parsed.job.desirableRequirements.map((r) => (
                        <li key={r}>• {r}</li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                <section>
                  <h2 className="mb-2 text-sm font-semibold">Recomendações antes de gerar</h2>
                  <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                    {analysis.recommendations.map((rec) => (
                      <li key={rec}>{rec}</li>
                    ))}
                  </ol>
                </section>

                <Button size="lg" onClick={handleGenerate} disabled={generating}>
                  <Sparkles className="mr-2 h-4 w-4" aria-hidden />
                  Gerar currículo ATS para esta vaga
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          {parsed && analysis ? (
            <>
              <Card>
                <CardContent className="flex flex-col items-center gap-2 py-6">
                  <MatchScore score={analysis.match.score} />
                  <p className="text-sm text-muted-foreground">{analysis.match.label}</p>
                </CardContent>
              </Card>
              <MatchBreakdown match={analysis.match} />
            </>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Como funciona</CardTitle>
                <CardDescription>
                  Extraímos requisitos, responsabilidades, local, modalidade e senioridade do
                  anúncio, comparamos com o seu perfil e montamos um currículo ATS usando apenas os
                  dados que você já cadastrou.
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
