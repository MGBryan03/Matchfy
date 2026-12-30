import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Link2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { JobCard } from "@/components/job-card";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useApp } from "@/lib/store";
import { useJobAreas, useJobsServerSearch } from "@/lib/jobs";
import { rankJobs } from "@/services/matching";

export const Route = createFileRoute("/_app/jobs/")({
  head: () => ({
    meta: [
      { title: "Encontrar vagas — Matchfy" },
      { name: "description", content: "Explore vagas ordenadas pela sua compatibilidade real." },
      { property: "og:title", content: "Encontrar vagas — Matchfy" },
      {
        property: "og:description",
        content: "Vagas ordenadas por compatibilidade com seu perfil.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JobsPage,
});

function JobsPage() {
  const { state } = useApp();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [workModel, setWorkModel] = useState("all");
  const [seniority, setSeniority] = useState("all");
  const [area, setArea] = useState("all");
  const [minScore, setMinScore] = useState([0]);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, workModel, seniority, area]);

  // Busca, filtros e paginação no servidor; match ordena/filtra a página atual.
  const search = useJobsServerSearch({
    query: debouncedQuery,
    workModel,
    seniority,
    area,
    page,
    pageSize: 20,
  });
  const areasQuery = useJobAreas();
  const allJobs = useMemo(() => search.data?.jobs ?? [], [search.data?.jobs]);
  const getCompany =
    search.data?.getCompany ??
    (() => ({
      id: "unknown",
      name: "Empresa não informada",
      logo: "??",
      description: "",
      website: "",
    }));
  const isLoading = search.isLoading;
  const isLive = search.data?.isLive ?? false;
  const totalCount = search.data?.totalCount ?? 0;
  const totalPages = search.data?.totalPages ?? 1;

  const ranked = useMemo(() => rankJobs(state.profile, allJobs), [state.profile, allJobs]);
  const areas = areasQuery.data ?? [];

  const results = ranked.filter((match) => match.score >= (minScore[0] ?? 0));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Encontrar vagas</h1>
          <p className="mt-1 text-muted-foreground">
            {isLoading
              ? "Carregando vagas atualizadas..."
              : `${totalCount} vagas encontradas no servidor; esta página está ordenada pela compatibilidade com seu perfil.`}
            {isLive && !isLoading ? " Fonte: banco de vagas sincronizado." : ""}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/jobs/import">
            <Link2 className="mr-2 h-4 w-4" aria-hidden />
            Colar link de uma vaga
          </Link>
        </Button>
      </header>

      <div className="grid gap-4 rounded-xl border bg-card p-4 lg:grid-cols-5">
        <div className="space-y-2 lg:col-span-2">
          <Label htmlFor="job-search">Buscar</Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="job-search"
              className="pl-9"
              placeholder="Cargo, empresa ou tecnologia"
              value={query}
              maxLength={80}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <FilterSelect
          label="Modalidade"
          value={workModel}
          onChange={setWorkModel}
          options={["Presencial", "Híbrido", "Remoto"]}
        />
        <FilterSelect
          label="Senioridade"
          value={seniority}
          onChange={setSeniority}
          options={["Estágio", "Júnior", "Pleno", "Sênior", "Especialista", "Liderança"]}
        />
        <FilterSelect label="Área" value={area} onChange={setArea} options={areas} />

        <div className="space-y-2 lg:col-span-5">
          <Label htmlFor="min-score">Compatibilidade mínima nesta página: {minScore[0]}%</Label>
          <Slider
            id="min-score"
            value={minScore}
            onValueChange={setMinScore}
            max={100}
            step={5}
            className="max-w-md"
          />
        </div>
      </div>

      {search.data?.isDemo && (
        <Alert>
          <AlertTitle>Catálogo demo (desenvolvimento)</AlertTitle>
          <AlertDescription>
            Estas vagas são fictícias, só para desenvolvimento. Candidaturas estão bloqueadas nelas.
          </AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <LoadingState />
      ) : search.isError ? (
        <ErrorState
          title="Não foi possível carregar as vagas"
          description="A busca no servidor falhou. Nenhuma vaga demo foi exibida no lugar."
          onRetry={() => void search.refetch()}
        />
      ) : results.length === 0 ? (
        <EmptyState
          title="Nenhuma vaga encontrada"
          description="Ajuste a busca/filtros ou reduza a compatibilidade mínima desta página."
        />
      ) : (
        <div className="grid gap-4">
          {results.map((match) => {
            const job = allJobs.find((j) => j.id === match.jobId);
            return job ? (
              <JobCard
                key={job.id}
                job={job}
                score={match.score}
                company={getCompany(job.companyId)}
              />
            ) : null;
          })}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label="Paginação de vagas">
          <Button
            variant="outline"
            disabled={page <= 1 || search.isFetching}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Anterior
          </Button>
          <span className="text-sm text-muted-foreground">
            Página {page} de {totalPages} · {totalCount} vagas
          </span>
          <Button
            variant="outline"
            disabled={page >= totalPages || search.isFetching}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Próxima
          </Button>
        </nav>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas</SelectItem>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
