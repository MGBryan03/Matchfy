import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FileUp, Link2, ClipboardPaste, Loader2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useApp } from "@/lib/store";
import { extractResumeText, fetchProfilePage } from "@/lib/resume-import.functions";
import {
  parseResumeText,
  toEducation,
  toExperiences,
  toSkills,
  type ParsedResume,
} from "@/services/resume-parser";

export const Route = createFileRoute("/_app/import-curriculo")({
  head: () => ({
    meta: [
      { title: "Importar currículo — Matchfy" },
      {
        name: "description",
        content:
          "Preencha seu perfil automaticamente a partir de um PDF do currículo ou de um perfil do LinkedIn, Indeed ou InfoJobs.",
      },
      { property: "og:title", content: "Importar currículo — Matchfy" },
      {
        property: "og:description",
        content: "Importe seus dados profissionais em segundos e revise antes de salvar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ImportProfilePage,
});

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.readAsDataURL(file);
  });
}

function ImportProfilePage() {
  const { updateProfile } = useApp();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [rawText, setRawText] = useState("");
  const [url, setUrl] = useState("");
  const [pasted, setPasted] = useState("");
  const [parsed, setParsed] = useState<ParsedResume | null>(null);

  function analyze(text: string, origin: string) {
    const result = parseResumeText(text);
    setRawText(text);
    setParsed(result);
    const found =
      result.experiences.length + result.education.length + result.skills.length;
    if (found === 0) {
      toast.warning(
        `Lemos o ${origin}, mas encontramos poucos dados estruturados. Revise e ajuste abaixo.`,
      );
    } else {
      toast.success(`Dados extraídos do ${origin}. Revise antes de salvar.`);
    }
  }

  async function handlePdf(file: File) {
    setLoading(true);
    try {
      const base64 = await fileToBase64(file);
      const res = await extractResumeText({ data: { fileName: file.name, base64 } });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      analyze(res.text, "PDF");
    } catch {
      toast.error("Não foi possível ler o arquivo.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUrl() {
    if (!/^https?:\/\//i.test(url)) {
      toast.error("Cole um link completo, começando com https://");
      return;
    }
    setLoading(true);
    try {
      const res = await fetchProfilePage({ data: { url } });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      analyze(res.text, "perfil");
    } catch {
      toast.error("Não foi possível acessar o link.");
    } finally {
      setLoading(false);
    }
  }

  function applyToProfile() {
    if (!parsed) return;
    updateProfile((profile) => ({
      ...profile,
      personal: {
        ...profile.personal,
        fullName: parsed.fullName || profile.personal.fullName,
        headline: parsed.headline || profile.personal.headline,
        email: parsed.email || profile.personal.email,
        phone: parsed.phone || profile.personal.phone,
        city: parsed.city || profile.personal.city,
        state: parsed.state || profile.personal.state,
        linkedin: parsed.linkedin || profile.personal.linkedin,
        github: parsed.github || profile.personal.github,
        portfolio: parsed.portfolio || profile.personal.portfolio,
      },
      experiences: parsed.experiences.length
        ? [...toExperiences(parsed), ...profile.experiences]
        : profile.experiences,
      education: parsed.education.length
        ? [...toEducation(parsed), ...profile.education]
        : profile.education,
      skills: parsed.skills.length
        ? [
            ...toSkills(parsed).filter(
              (s) =>
                !profile.skills.some(
                  (existing) => existing.name.toLowerCase() === s.name.toLowerCase(),
                ),
            ),
            ...profile.skills,
          ]
        : profile.skills,
      languages: parsed.languages.length
        ? [
            ...parsed.languages.map((l, i) => ({
              id: `lang-import-${Date.now()}-${i}`,
              language: l.language,
              level: l.level,
            })),
            ...profile.languages,
          ]
        : profile.languages,
      certifications: parsed.certifications.length
        ? [
            ...parsed.certifications.map((c, i) => ({
              id: `cert-import-${Date.now()}-${i}`,
              name: c.name,
              institution: c.institution,
              date: c.date,
            })),
            ...profile.certifications,
          ]
        : profile.certifications,
      goal: {
        ...profile.goal,
        bio: profile.goal.bio || parsed.summary,
        targetRole: profile.goal.targetRole || parsed.headline,
      },
    }));
    toast.success("Perfil atualizado com os dados importados.");
    void navigate({ to: "/profile" });
  }

  function patch(next: Partial<ParsedResume>) {
    setParsed((prev) => (prev ? { ...prev, ...next } : prev));
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Importar currículo</h1>
        <p className="mt-1 text-muted-foreground">
          Traga seus dados de um PDF ou de um perfil online em vez de preencher tudo do zero.
          Nada é salvo antes da sua revisão.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">De onde vamos importar?</CardTitle>
          <CardDescription>
            Aceitamos PDF do currículo, link de perfil público (LinkedIn, Indeed, InfoJobs,
            Catho) ou texto colado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="pdf">
            <TabsList>
              <TabsTrigger value="pdf">
                <FileUp className="mr-2 h-4 w-4" aria-hidden />
                PDF
              </TabsTrigger>
              <TabsTrigger value="link">
                <Link2 className="mr-2 h-4 w-4" aria-hidden />
                Link do perfil
              </TabsTrigger>
              <TabsTrigger value="texto">
                <ClipboardPaste className="mr-2 h-4 w-4" aria-hidden />
                Colar texto
              </TabsTrigger>
            </TabsList>

            <TabsContent value="pdf" className="space-y-3 pt-4">
              <Label htmlFor="resume-pdf">Arquivo PDF do seu currículo</Label>
              <Input
                id="resume-pdf"
                type="file"
                accept="application/pdf,.pdf"
                disabled={loading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handlePdf(file);
                  e.target.value = "";
                }}
              />
              <p className="text-sm text-muted-foreground">
                PDFs digitalizados como imagem não têm texto legível — nesse caso, use a aba
                "Colar texto".
              </p>
            </TabsContent>

            <TabsContent value="link" className="space-y-3 pt-4">
              <Label htmlFor="profile-url">Link do perfil</Label>
              <Input
                id="profile-url"
                placeholder="https://www.linkedin.com/in/seu-perfil"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              <Button onClick={() => void handleUrl()} disabled={loading}>
                {loading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Wand2 className="mr-2 h-4 w-4" aria-hidden />
                )}
                Ler perfil
              </Button>
              <p className="text-sm text-muted-foreground">
                Perfis privados ou protegidos por login não podem ser lidos. Se acontecer, abra
                o perfil, copie o conteúdo e use a aba "Colar texto".
              </p>
            </TabsContent>

            <TabsContent value="texto" className="space-y-3 pt-4">
              <Label htmlFor="resume-text">Conteúdo do currículo ou perfil</Label>
              <Textarea
                id="resume-text"
                rows={10}
                placeholder="Cole aqui o texto completo do seu currículo..."
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
              />
              <Button
                onClick={() => {
                  if (pasted.trim().length < 60) {
                    toast.error("Cole um texto maior para conseguirmos extrair os dados.");
                    return;
                  }
                  analyze(pasted, "texto");
                }}
              >
                <Wand2 className="mr-2 h-4 w-4" aria-hidden />
                Extrair dados
              </Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {parsed && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Revise os dados encontrados</CardTitle>
            <CardDescription>
              Só usamos o que estava no seu documento. Ajuste o que precisar antes de salvar.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Nome completo"
                value={parsed.fullName}
                onChange={(v) => patch({ fullName: v })}
              />
              <Field
                label="Título profissional"
                value={parsed.headline}
                onChange={(v) => patch({ headline: v })}
              />
              <Field label="E-mail" value={parsed.email} onChange={(v) => patch({ email: v })} />
              <Field
                label="Telefone"
                value={parsed.phone}
                onChange={(v) => patch({ phone: v })}
              />
              <Field label="Cidade" value={parsed.city} onChange={(v) => patch({ city: v })} />
              <Field label="Estado" value={parsed.state} onChange={(v) => patch({ state: v })} />
              <Field
                label="LinkedIn"
                value={parsed.linkedin}
                onChange={(v) => patch({ linkedin: v })}
              />
              <Field
                label="Portfólio"
                value={parsed.portfolio}
                onChange={(v) => patch({ portfolio: v })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="import-summary">Resumo profissional</Label>
              <Textarea
                id="import-summary"
                rows={4}
                value={parsed.summary}
                onChange={(e) => patch({ summary: e.target.value })}
              />
            </div>

            <Separator />

            <section className="space-y-2">
              <h2 className="text-sm font-semibold">
                Experiências encontradas ({parsed.experiences.length})
              </h2>
              {parsed.experiences.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma experiência identificada — você poderá adicioná-las no perfil.
                </p>
              ) : (
                <ul className="space-y-2">
                  {parsed.experiences.map((exp, i) => (
                    <li key={`${exp.role}-${i}`} className="rounded-md border p-3 text-sm">
                      <p className="font-medium">{exp.role}</p>
                      <p className="text-muted-foreground">
                        {[exp.company, exp.period].filter(Boolean).join(" • ")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-semibold">
                Formação encontrada ({parsed.education.length})
              </h2>
              {parsed.education.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma formação identificada.</p>
              ) : (
                <ul className="space-y-2">
                  {parsed.education.map((edu, i) => (
                    <li key={`${edu.course}-${i}`} className="rounded-md border p-3 text-sm">
                      <p className="font-medium">{edu.course}</p>
                      <p className="text-muted-foreground">
                        {[edu.institution, edu.period].filter(Boolean).join(" • ")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-semibold">
                Competências ({parsed.skills.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                {parsed.skills.map((skill, i) => (
                  <Badge
                    key={`${skill}-${i}`}
                    variant="secondary"
                    className="cursor-pointer"
                    onClick={() =>
                      patch({ skills: parsed.skills.filter((_, index) => index !== i) })
                    }
                    title="Clique para remover"
                  >
                    {skill}
                  </Badge>
                ))}
                {parsed.skills.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Nenhuma competência identificada.
                  </p>
                )}
              </div>
            </section>

            {parsed.languages.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-sm font-semibold">Idiomas ({parsed.languages.length})</h2>
                <div className="flex flex-wrap gap-2">
                  {parsed.languages.map((lang, i) => (
                    <Badge key={`${lang.language}-${i}`} variant="outline">
                      {lang.language} — {lang.level}
                    </Badge>
                  ))}
                </div>
              </section>
            )}

            <div className="flex flex-wrap gap-2">
              <Button onClick={applyToProfile}>Salvar no meu perfil</Button>
              <Button variant="outline" onClick={() => setParsed(parseResumeText(rawText))}>
                Reprocessar
              </Button>
              <Button variant="ghost" onClick={() => setParsed(null)}>
                Descartar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `import-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
