import { Link } from "@tanstack/react-router";
import { Building2, Clock, MapPin, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MatchScore } from "@/components/match-score";
import { useJobsData } from "@/lib/jobs";
import type { Company, Job } from "@/lib/types";
import { isDemoJob } from "@/lib/stage5";

function salaryLabel(job: Job) {
  if (!job.salaryMin && !job.salaryMax) return "A combinar";
  const fmt = (v?: number) =>
    v
      ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })
      : "";
  return `${fmt(job.salaryMin)} – ${fmt(job.salaryMax)}`;
}

export function relativeDate(iso: string) {
  const days = Math.max(
    0,
    Math.round((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24)),
  );
  if (days === 0) return "Publicada hoje";
  if (days === 1) return "Publicada ontem";
  return `Publicada há ${days} dias`;
}

export function JobCard({
  job,
  score,
  company: companyProp,
}: {
  job: Job;
  score: number;
  company?: Company;
}) {
  const { getCompany } = useJobsData();
  const company = companyProp ?? getCompany(job.companyId);

  return (
    <Card className="card-hover">
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 gap-4">
          <div
            aria-hidden
            className="ink-panel flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-sm font-semibold"
          >
            {company.logo}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-semibold">{job.title}</h3>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Building2 className="h-3.5 w-3.5" aria-hidden />
              {company.name}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="gap-1">
                <MapPin className="h-3 w-3" aria-hidden />
                {job.location}
              </Badge>
              {isDemoJob(job) && <Badge variant="destructive">Demo — não é uma vaga real</Badge>}
              <Badge variant="secondary">{job.workModel}</Badge>
              <Badge variant="secondary">{job.seniority}</Badge>
              <Badge variant="outline" className="gap-1">
                <Wallet className="h-3 w-3" aria-hidden />
                {salaryLabel(job)}
              </Badge>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" aria-hidden />
              {relativeDate(job.publishedAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
          <MatchScore score={score} size="sm" />
          <div className="flex flex-wrap justify-end gap-2">
            <Button asChild size="sm" variant="outline">
              <Link to="/jobs/$jobId" params={{ jobId: job.id }}>
                Ver vaga
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/resume/create" search={{ jobId: job.id }}>
                Criar currículo ATS
              </Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
