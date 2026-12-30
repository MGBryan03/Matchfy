import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Briefcase, MapPin, Search, ShieldAlert, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listPublicJobs } from "@/lib/public-jobs.functions";
import {
  filterPublicJobs,
  publicJobSlug,
  truncateDescription,
  type PublicJob,
} from "@/lib/public-portal";

export const Route = createFileRoute("/vagas/")({
  loader: () => listPublicJobs({ data: { limit: 200 } }),
  head: () => ({
    meta: [
      { title: "Vagas abertas — Portal público de vagas | Matchfy" },
      {
        name: "description",
        content:
          "Vagas reais sincronizadas de fontes públicas. Veja requisitos, salário quando informado e calcule seu Match e o custo do deslocamento.",
      },
      { property: "og:title", content: "Vagas abertas | Matchfy" },
      {
        property: "og:description",
        content: "Portal público de vagas do Matchfy: requisitos claros, sem vaga demo.",
      },
      { property: "og:type", content: "website" },
      { name: "robots", content: "index, follow" },
    ],
    links: [{ rel: "canonical", href: "/vagas" }],
  }),
  component: PublicJobsPage,
});

const salaryLabel = (job: PublicJob) => {
  if (job.salaryMin == null && job.salaryMax == null) return "Salário não informado";
  const fmt = (v: number) =>
    v.toLocaleString("pt-BR", {
      style: "currency",
      currency: job.salaryCurrency ?? "BRL",
      maximumFractionDigits: 0,
    });
  const period = job.salaryPeriod === "hour" ? "/h" : job.salaryPeriod === "year" ? "/ano" : "/mês";
  if (job.salaryMin != null && job.salaryMax != null)
    return `${fmt(job.salaryMin)} – ${fmt(job.salaryMax)}${period}`;
  return `${fmt((job.salaryMin ?? job.salaryMax) as number)}${period}`;
};

function PublicJobsPage() {
  const { jobs, source } = Route.useLoaderData();
  const [query, setQuery] = useState("");
  const [workModel, setWorkModel] = useState("all");
  const [seniority, setSeniority] = useState("all");
  const [sort, setSort] = useState<"recent" | "salary">("recent");
  const visible = useMemo(
    () => filterPublicJobs(jobs, { query, workModel, seniority, sort }),
    [jobs, query, workModel, seniority, sort],
  );

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            Matchfy
          </Link>
          <nav className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link to="/planos">Planos</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/login">Entrar</Link>
            </Button>
            <Button asChild>
              <Link to="/signup">Criar conta</Link>
            </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Vagas abertas</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Vagas reais de fontes públicas, sem demonstração. Abra uma vaga para ver requisitos,
          estimar o deslocamento e — com conta — calcular seu Match e gerar o currículo ATS.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              className="pl-9"
              placeholder="Cargo, empresa, habilidade ou cidade…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Buscar vagas"
            />
          </div>
          <Select value={workModel} onValueChange={setWorkModel}>
            <SelectTrigger className="w-full sm:w-40" aria-label="Modalidade">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toda modalidade</SelectItem>
              <SelectItem value="Remoto">Remoto</SelectItem>
              <SelectItem value="Híbrido">Híbrido</SelectItem>
              <SelectItem value="Presencial">Presencial</SelectItem>
            </SelectContent>
          </Select>
          <Select value={seniority} onValueChange={setSeniority}>
            <SelectTrigger className="w-full sm:w-40" aria-label="Senioridade">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toda senioridade</SelectItem>
              {["Estágio", "Júnior", "Pleno", "Sênior", "Especialista", "Liderança"].map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as "recent" | "salary")}>
            <SelectTrigger className="w-full sm:w-44" aria-label="Ordenar">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Mais recentes</SelectItem>
              <SelectItem value="salary">Maior salário</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <p className="mt-4 text-sm text-muted-foreground" role="status">
          {source === "unavailable"
            ? "Não foi possível carregar as vagas agora. Tente novamente em instantes."
            : `${visible.length} vaga(s) encontrada(s).`}
        </p>

        {visible.length === 0 ? (
          <Card className="mt-6">
            <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
              <Briefcase className="h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="font-medium">Nenhuma vaga pública com esses filtros no momento.</p>
              <p className="max-w-md text-sm text-muted-foreground">
                Não exibimos vagas de demonstração aqui. Crie sua conta e ative alertas para ser
                avisado quando surgirem vagas compatíveis.
              </p>
              <Button asChild>
                <Link to="/signup">Criar conta e ativar alertas</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {visible.map((job) => (
              <li key={job.id}>
                <Card className="card-hover h-full">
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{job.workModel}</Badge>
                      <Badge variant="outline">{job.seniority}</Badge>
                      {job.scamRiskLevel === "medium" && (
                        <Badge variant="outline" className="text-amber-600">
                          <ShieldAlert className="mr-1 h-3 w-3" aria-hidden /> Verifique a fonte
                        </Badge>
                      )}
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold leading-snug">
                        <Link
                          to="/vagas/$slug"
                          params={{ slug: publicJobSlug(job) }}
                          className="hover:text-primary hover:underline"
                        >
                          {job.title}
                        </Link>
                      </h2>
                      <p className="text-sm font-medium text-muted-foreground">{job.companyName}</p>
                    </div>
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {truncateDescription(job.description, 220)}
                    </p>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <MapPin className="h-4 w-4" aria-hidden />
                        {job.location}
                      </span>
                      <span className="font-medium">{salaryLabel(job)}</span>
                    </div>
                    <Button asChild variant="outline" className="w-full">
                      <Link to="/vagas/$slug" params={{ slug: publicJobSlug(job) }}>
                        Ver vaga e requisitos
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </main>
      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <span>© {new Date().getFullYear()} Matchfy</span>
          <nav className="flex gap-4">
            <Link to="/privacidade" className="hover:underline">
              Privacidade
            </Link>
            <Link to="/termos" className="hover:underline">
              Termos
            </Link>
            <Link to="/planos" className="hover:underline">
              Planos
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
