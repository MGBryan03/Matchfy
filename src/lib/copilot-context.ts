import type { Application, Job, MatchResult, Profile, Resume } from "@/lib/types";
import type { CareerScoreResult } from "@/services/career";
import type { RecentAts, SavedRoadmap } from "@/lib/career-data";

/** Contexto controlado: só o essencial, em blocos fixos, com limites de tamanho. */
export function buildCopilotContext(input: {
  profile: Profile;
  resumes: Resume[];
  applications: Application[];
  ats: RecentAts[];
  score: CareerScoreResult;
  roadmap: SavedRoadmap | null;
  topMatches: MatchResult[];
  getJob: (id: string) => Job | undefined;
}): string {
  const p = input.profile;
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
  const primary = input.resumes.find((r) => r.isPrimary) ?? input.resumes[0];
  const blocks: string[] = [];

  blocks.push(
    `USER PROFILE\nTítulo: ${p.personal.headline || "-"}\nLocal: ${[p.personal.city, p.personal.state].filter(Boolean).join("/") || "-"}\nResumo: ${cut(p.goal.bio || "-", 400)}\nSkills: ${p.skills.map((s) => `${s.name} (${s.level})`).join(", ") || "-"}\nExperiências:\n${
      p.experiences
        .map(
          (e) =>
            `- ${e.role} @ ${e.company} (${e.startDate}–${e.current ? "atual" : e.endDate}): ${cut([e.description, e.achievements].filter(Boolean).join(" | "), 250)}`,
        )
        .join("\n") || "- nenhuma"
    }\nFormação: ${p.education.map((e) => `${e.degree} ${e.course} - ${e.institution}`).join("; ") || "-"}\nCertificações: ${p.certifications.map((c) => c.name).join(", ") || "-"}\nIdiomas: ${p.languages.map((l) => `${l.language} ${l.level}`).join(", ") || "-"}`,
  );
  blocks.push(
    primary
      ? `CURRENT RESUME\n${primary.name} — ATS ${primary.atsScore}/100 (${input.resumes.length} currículo(s) no total)\nResumo: ${cut(primary.content.summary, 400)}`
      : "CURRENT RESUME\nNenhum currículo criado.",
  );
  blocks.push(
    `CURRENT GOAL\nCargo: ${p.goal.targetRole || "-"} | Senioridade: ${p.goal.seniority || "-"} | Área: ${p.goal.area || "-"} | Modelo: ${p.goal.workModel || "-"} | Anos exp.: ${p.goal.yearsOfExperience}`,
  );
  blocks.push(
    `CAREER SCORE\n${input.score.total}/1000 (${input.score.level})\n${input.score.categories.map((c) => `- ${c.label}: ${c.score}/${c.max} — ${c.explanation}`).join("\n")}\nPróximas ações: ${
      input.score.actions
        .slice(0, 4)
        .map((a) => `${a.title} (+${a.impact})`)
        .join("; ") || "-"
    }\nBadges: ${
      input.score.badges
        .filter((b) => b.earned)
        .map((b) => b.name)
        .join(", ") || "nenhuma"
    }`,
  );
  blocks.push(
    `RECENT ATS RESULTS\n${
      input.ats
        .slice(0, 5)
        .map((a) => `- ${a.job}: ${a.score ?? "-"}/100 (${a.created_at.slice(0, 10)})`)
        .join("\n") || "- nenhuma análise"
    }`,
  );
  blocks.push(
    `TOP JOB MATCHES\n${
      input.topMatches
        .slice(0, 5)
        .map((m) => {
          const j = input.getJob(m.jobId);
          return `- ${j?.title ?? m.jobId} (${m.score}%) faltando: ${m.missing.slice(0, 5).join(", ") || "-"}`;
        })
        .join("\n") || "- nenhuma"
    }`,
  );
  const r = input.roadmap;
  blocks.push(
    r
      ? `CAREER ROADMAP\nObjetivo: ${r.target.role} ${r.target.seniority} (${r.target.area || "-"}, prazo ${r.target.deadline || "-"}) — ${r.readiness}% preparado\n${r.steps.map((s, i) => `Etapa ${i + 1}: ${s.title} [${s.status}, ${s.progress}%, prioridade ${s.priority}]`).join("\n")}`
      : "CAREER ROADMAP\nAinda não criado.",
  );
  const counts = input.applications.reduce<Record<string, number>>(
    (acc, a) => ((acc[a.status] = (acc[a.status] ?? 0) + 1), acc),
    {},
  );
  blocks.push(
    `APPLICATIONS\nTotal: ${input.applications.length} — ${
      Object.entries(counts)
        .map(([k, v]) => `${k}: ${v}`)
        .join(", ") || "-"
    }`,
  );

  return cut(blocks.join("\n\n"), 11500);
}
