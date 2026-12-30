import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Radar,
  Search,
  Save,
  Bookmark,
  BookmarkCheck,
  Mic,
  FileText,
  ScanSearch,
  Target,
  ArrowRight,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HunterFilterFields } from "@/components/hunter-filters";
import { EmptyState, LoadingState, ErrorState } from "@/components/states";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { useSubscription } from "@/lib/subscription";
import {
  emptyHunterFilters,
  hunterRank,
  hunterVisibleCount,
  matchBand,
  type HunterFilters,
} from "@/lib/stage4";
import { isDemoJob } from "@/lib/stage5";
import { supabase } from "@/integrations/supabase/client";
import { uid } from "@/lib/profile-utils";

export const Route = createFileRoute("/_app/job-hunter")({
  head: () => ({
    meta: [
      { title: "Job Hunter AI — Matchfy" },
      {
        name: "description",
        content:
          "Oportunidades organizadas pela compatibilidade com seu perfil e suas preferências.",
      },
      { property: "og:title", content: "Job Hunter AI — Matchfy" },
      {
        property: "og:description",
        content: "Encontre vagas, personalize seu currículo e prepare-se para entrevistas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JobHunterPage,
});

function JobHunterPage() {
  const { state, toggleSavedJob, upsertApplication } = useApp();
  const { jobs, getCompany, isLoading, isError, isDemo, refetch } = useJobsData();
  const { subscription, promptUpgrade } = useSubscription();
  const [filters, setFilters] = useState<HunterFilters>(emptyHunterFilters);
  const [applied, setApplied] = useState<HunterFilters>(emptyHunterFilters);
  const [band, setBand] = useState("all");
  const [saving, setSaving] = useState(false);
  const prefs = useQuery({
    queryKey: ["hunter-preferences", state.account?.id],
    enabled: !!state.account,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_hunter_preferences")
        .select("filters")
        .eq("user_id", state.account?.id ?? "")
        .maybeSingle();
      if (error) throw error;
      return data
        ? { ...emptyHunterFilters, ...(data.filters as unknown as HunterFilters) }
        : emptyHunterFilters;
    },
  });
  useEffect(() => {
    if (prefs.data) {
      setFilters(prefs.data);
      setApplied(prefs.data);
    }
  }, [prefs.data]);
  const ranked = useMemo(
    () => hunterRank(state.profile, jobs, applied, (id) => getCompany(id).name),
    [state.profile, jobs, applied, getCompany],
  );
  const filtered = ranked.filter((r) => band === "all" || matchBand(r.match.score) === band);
  const visible = filtered.slice(0, hunterVisibleCount(subscription.plan, filtered.length));
  async function savePreferences() {
    if (!state.account) return;
    setSaving(true);
    const { error } = await supabase.from("job_hunter_preferences").upsert({
      user_id: state.account.id,
      filters: filters as never,
      updated_at: new Date().toISOString(),
    });
    setSaving(false);
    if (error) toast.error("Não foi possível salvar suas preferências.");
    else {
      setApplied(filters);
      toast.success("Preferências salvas.");
    }
  }
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold">
            <Radar className="h-7 w-7 text-primary" />
            Job Hunter AI
          </h1>
          <p className="mt-1 text-muted-foreground">
            Encontre oportunidades que realmente combinam com você.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/job-alerts">
            <Bell className="mr-2 h-4 w-4" />
            Alertas de vagas
          </Link>
        </Button>
      </header>
      {subscription.plan === "free" && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-l-4 border-primary bg-accent p-4">
          <span className="text-sm">Free · até 5 oportunidades por busca</span>
          <Button size="sm" onClick={() => promptUpgrade("JOB_HUNTER_AI")}>
            Ver todas com Premium
          </Button>
        </div>
      )}
      <section className="space-y-5 border-y py-5">
        <HunterFilterFields value={filters} onChange={setFilters} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setApplied(filters)}>
            <Search className="mr-2 h-4 w-4" />
            Buscar oportunidades
          </Button>
          <Button variant="outline" disabled={saving} onClick={() => void savePreferences()}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Salvando…" : "Salvar preferências"}
          </Button>
        </div>
      </section>
      {prefs.isError && (
        <ErrorState title="Preferências não carregadas" onRetry={() => void prefs.refetch()} />
      )}
      {isError && (
        <ErrorState
          title="Não foi possível carregar as vagas"
          description="Nenhuma vaga demo foi exibida no lugar."
          onRetry={refetch}
        />
      )}
      {isDemo && (
        <p className="border-l-4 border-destructive bg-accent p-4 text-sm">
          Catálogo demo de desenvolvimento: vagas fictícias, candidaturas bloqueadas.
        </p>
      )}
      <Tabs value={band} onValueChange={setBand}>
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="all">Todas ({ranked.length})</TabsTrigger>
          <TabsTrigger value="high">
            Alta compatibilidade ({ranked.filter((r) => matchBand(r.match.score) === "high").length}
            )
          </TabsTrigger>
          <TabsTrigger value="medium">
            Média ({ranked.filter((r) => matchBand(r.match.score) === "medium").length})
          </TabsTrigger>
          <TabsTrigger value="low">
            Baixa ({ranked.filter((r) => matchBand(r.match.score) === "low").length})
          </TabsTrigger>
        </TabsList>
      </Tabs>
      {isLoading ? (
        <LoadingState />
      ) : !visible.length ? (
        <EmptyState
          title="Nenhuma oportunidade com esses critérios"
          description="Tente ampliar o cargo, a localização ou as preferências salariais."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map(({ job, match }) => {
            const saved = state.savedJobs.includes(job.id);
            const application = state.applications.find((a) => a.jobId === job.id);
            const color =
              matchBand(match.score) === "high"
                ? "text-success"
                : matchBand(match.score) === "medium"
                  ? "text-warning"
                  : "text-muted-foreground";
            return (
              <article
                key={job.id}
                className="flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="break-words text-lg font-semibold">{job.title}</h2>
                    <p className="text-sm text-muted-foreground">
                      {getCompany(job.companyId).name}
                    </p>
                  </div>
                  <div className={`shrink-0 text-right ${color}`}>
                    <p className="text-2xl font-bold">{match.score}%</p>
                    <span className="text-xs">MATCH</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">{job.workModel}</Badge>
                  <Badge variant="outline">{job.seniority}</Badge>
                  <span className="text-sm text-muted-foreground">{job.location}</span>
                </div>
                <p className="text-sm">
                  {job.requirements.length
                    ? `Você atende ${match.matched.length} de ${job.requirements.length} requisitos principais.`
                    : "Esta vaga não informa requisitos principais."}{" "}
                  {match.missing.length > 0 &&
                    "Seu currículo pode ser otimizado para aumentar sua compatibilidade."}
                </p>
                <p className="text-sm text-muted-foreground">
                  {job.salaryMin
                    ? `A partir de ${job.salaryMin.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                    : "Salário não informado"}
                </p>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/ats-score" search={{ jobId: job.id }}>
                      <ScanSearch className="mr-1 h-4 w-4" />
                      Analisar
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/jobs/$jobId" params={{ jobId: job.id }}>
                      <Target className="mr-1 h-4 w-4" />
                      Ver match
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/curriculo-inteligente" search={{ jobId: job.id }}>
                      Otimizar currículo
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/resume/create" search={{ jobId: job.id }}>
                      <FileText className="mr-1 h-4 w-4" />
                      Criar currículo personalizado
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/interview-simulator" search={{ jobId: job.id }}>
                      <Mic className="mr-1 h-4 w-4" />
                      Simular entrevista
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/smart-application" search={{ jobId: job.id }}>
                      Smart Application
                    </Link>
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleSavedJob(job.id)}>
                    {saved ? (
                      <BookmarkCheck className="mr-1 h-4 w-4" />
                    ) : (
                      <Bookmark className="mr-1 h-4 w-4" />
                    )}
                    {saved ? "Salva" : "Salvar"}
                  </Button>
                  {application ? (
                    <Button size="sm" asChild variant="secondary">
                      <Link to="/applications">Acompanhar candidatura</Link>
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={isDemoJob(job)}
                      onClick={() => {
                        void upsertApplication({
                          id: uid("app"),
                          jobId: job.id,
                          jobSnapshot: job,
                          companyName: getCompany(job.companyId).name,
                          status: "Interessado",
                          appliedAt: "",
                          notes: "",
                          score: match.score,
                          submissionState: "saved",
                        }).then((ok) => {
                          if (ok)
                            toast.success(
                              "Oportunidade salva no quadro — ainda não enviada. Candidate-se pelo anúncio original e confirme no quadro.",
                            );
                          else toast.error("Não foi possível salvar a candidatura.");
                        });
                      }}
                    >
                      <ArrowRight className="mr-1 h-4 w-4" />
                      {isDemoJob(job) ? "Demo — candidatura bloqueada" : "Salvar no quadro"}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
