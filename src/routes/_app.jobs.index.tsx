import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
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
import { EmptyState } from "@/components/states";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { rankJobs } from "@/services/matching";

export const Route = createFileRoute("/_app/jobs/")({
  head: () => ({
    meta: [
      { title: "Encontrar vagas — Matchfy" },
      { name: "description", content: "Explore vagas ordenadas pela sua compatibilidade real." },
      { property: "og:title", content: "Encontrar vagas — Matchfy" },
      { property: "og:description", content: "Vagas ordenadas por compatibilidade com seu perfil." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JobsPage,
});

function JobsPage() {
  const { state } = useApp();
  const { jobs: allJobs, getCompany, isLoading, isLive } = useJobsData();
  const [query, setQuery] = useState("");
  const [workModel, setWorkModel] = useState("all");
  const [seniority, setSeniority] = useState("all");
  const [area, setArea] = useState("all");
  const [minScore, setMinScore] = useState([0]);

  const ranked = useMemo(() => rankJobs(state.profile, allJobs), [state.profile, allJobs]);
  const areas = useMemo(() => Array.from(new Set(allJobs.map((j) => j.area))).sort(), []);

  const results = ranked.filter((match) => {
    const job = allJobs.find((j) => j.id === match.jobId);
    if (!job) return false;
    const company = getCompany(job.companyId);
    const haystack = `${job.title} ${job.area} ${company.name} ${job.keywords.join(" ")}`.toLowerCase();
    if (query && !haystack.includes(query.toLowerCase())) return false;
    if (workModel !== "all" && job.workModel !== workModel) return false;
    if (seniority !== "all" && job.seniority !== seniority) return false;
    if (area !== "all" && job.area !== area) return false;
    if (match.score < (minScore[0] ?? 0)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Encontrar vagas</h1>
          <p className="mt-1 text-muted-foreground">
            {isLoading
              ? "Carregando vagas atualizadas..."
              : `${results.length} vagas de todas as áreas, ordenadas pela compatibilidade com seu perfil.`}
            {isLive && !isLoading ? " Atualizadas automaticamente a cada 2h." : ""}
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
          <Label htmlFor="min-score">Compatibilidade mínima: {minScore[0]}%</Label>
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

      {results.length === 0 ? (
        <EmptyState
          title="Nenhuma vaga encontrada"
          description="Ajuste os filtros ou reduza a compatibilidade mínima."
        />
      ) : (
        <div className="grid gap-4">
          {results.map((match) => {
            const job = allJobs.find((j) => j.id === match.jobId);
            return job ? <JobCard key={job.id} job={job} score={match.score} /> : null;
          })}
        </div>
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
