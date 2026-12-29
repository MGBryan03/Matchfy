import { createFileRoute, Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useApp } from "@/lib/store";
import { profileCompletion } from "@/lib/profile-utils";

export const Route = createFileRoute("/_app/profile")({
  head: () => ({
    meta: [
      { title: "Meu perfil — Matchfy" },
      { name: "description", content: "Revise experiências, formação e competências cadastradas." },
      { property: "og:title", content: "Meu perfil — Matchfy" },
      { property: "og:description", content: "Seu perfil profissional completo no Matchfy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { state } = useApp();
  const { profile } = state;
  const completion = profileCompletion(profile);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Meu perfil</h1>
          <p className="mt-1 text-muted-foreground">
            Estes dados alimentam o cálculo de compatibilidade e o currículo ATS.
          </p>
        </div>
        <Button asChild>
          <Link to="/onboarding">Editar perfil</Link>
        </Button>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Completude do perfil</CardTitle>
          <CardDescription>{completion.percent}% preenchido</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress value={completion.percent} aria-label={`Perfil ${completion.percent}% completo`} />
          {completion.missing.length > 0 && (
            <ul className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
              {completion.missing.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Informações pessoais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-medium">{profile.personal.fullName || "—"}</p>
            <p className="text-muted-foreground">{profile.personal.headline}</p>
            <p className="text-muted-foreground">
              {[profile.personal.city, profile.personal.state, profile.personal.country]
                .filter(Boolean)
                .join(", ")}
            </p>
            <p className="text-muted-foreground">{profile.personal.email}</p>
            <p className="text-muted-foreground">{profile.personal.phone}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Objetivo profissional</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted-foreground">
            <p>Cargo: {profile.goal.targetRole || "—"}</p>
            <p>Senioridade: {profile.goal.seniority || "—"}</p>
            <p>Modalidade: {profile.goal.workModel || "—"}</p>
            <p>Local desejado: {profile.goal.preferredLocation || "—"}</p>
            <p>Experiência: {profile.goal.yearsOfExperience || 0} anos</p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Experiências</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {profile.experiences.length === 0 && (
              <p className="text-muted-foreground">Nenhuma experiência cadastrada.</p>
            )}
            {profile.experiences.map((exp) => (
              <div key={exp.id}>
                <p className="font-medium">
                  {exp.role} — {exp.company}
                </p>
                <p className="text-muted-foreground">
                  {exp.startDate} — {exp.current ? "Atual" : exp.endDate}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Competências e idiomas</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {profile.skills.map((s) => (
              <Badge key={s.id} variant="secondary">
                {s.name}
              </Badge>
            ))}
            {profile.languages.map((l) => (
              <Badge key={l.id} variant="outline">
                {l.language} — {l.level}
              </Badge>
            ))}
            {profile.skills.length === 0 && profile.languages.length === 0 && (
              <p className="text-sm text-muted-foreground">Nada cadastrado ainda.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
