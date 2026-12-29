import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/lib/store";
import { uid } from "@/lib/profile-utils";
import type {
  Certification,
  Education,
  Experience,
  Language,
  Seniority,
  Skill,
  SkillCategory,
  WorkModel,
} from "@/lib/types";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Monte seu perfil — Matchfy" },
      {
        name: "description",
        content: "Cadastre experiências, formação e competências para encontrar vagas compatíveis.",
      },
      { property: "og:title", content: "Monte seu perfil — Matchfy" },
      { property: "og:description", content: "Cadastre seu perfil profissional no Matchfy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OnboardingPage,
});

const stepTitles = [
  "Informações pessoais",
  "Experiência",
  "Formação",
  "Competências",
  "Objetivo profissional",
];

const seniorities: Seniority[] = ["Estágio", "Júnior", "Pleno", "Sênior", "Especialista", "Liderança"];
const workModels: WorkModel[] = ["Presencial", "Híbrido", "Remoto"];
const skillCategories: SkillCategory[] = ["Hard skill", "Soft skill", "Ferramenta", "Tecnologia"];

function OnboardingPage() {
  const { state, hydrated, updateProfile } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const profile = state.profile;

  useEffect(() => {
    if (hydrated && !state.account) void navigate({ to: "/login", replace: true });
  }, [hydrated, state.account, navigate]);

  const [experience, setExperience] = useState<Omit<Experience, "id">>({
    company: "",
    role: "",
    location: "",
    startDate: "",
    endDate: "",
    current: false,
    description: "",
    responsibilities: "",
    achievements: "",
  });
  const [education, setEducation] = useState<Omit<Education, "id">>({
    institution: "",
    course: "",
    degree: "",
    startDate: "",
    endDate: "",
    current: false,
  });
  const [skill, setSkill] = useState<Omit<Skill, "id">>({
    name: "",
    category: "Hard skill",
    level: "Intermediário",
  });
  const [certification, setCertification] = useState<Omit<Certification, "id">>({
    name: "",
    institution: "",
    date: "",
  });
  const [language, setLanguage] = useState<Omit<Language, "id">>({
    language: "",
    level: "Intermediário",
  });

  function setPersonal(field: keyof typeof profile.personal, value: string) {
    updateProfile((p) => ({ ...p, personal: { ...p.personal, [field]: value } }));
  }
  function setGoal(field: keyof typeof profile.goal, value: string | number) {
    updateProfile((p) => ({ ...p, goal: { ...p.goal, [field]: value } }));
  }

  function finish() {
    updateProfile((p) => ({ ...p, onboardingCompleted: true }));
    setDone(true);
    toast.success("Seu perfil está pronto.");
  }

  if (done) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-secondary/40 px-4">
        <Card className="w-full max-w-lg text-center">
          <CardContent className="flex flex-col items-center gap-4 py-14">
            <CheckCircle2 className="h-12 w-12 text-primary" aria-hidden />
            <h1 className="text-2xl font-bold">Seu perfil está pronto.</h1>
            <p className="text-sm text-muted-foreground">
              Já podemos comparar seu perfil com os requisitos das vagas disponíveis.
            </p>
            <Button size="lg" onClick={() => void navigate({ to: "/jobs" })}>
              Encontrar vagas compatíveis
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-secondary/40 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-primary">
          Etapa {step + 1} de {stepTitles.length}
        </p>
        <h1 className="mt-1 text-3xl font-bold">{stepTitles[step]}</h1>
        <Progress
          className="mt-4"
          value={((step + 1) / stepTitles.length) * 100}
          aria-label={`Progresso do onboarding: etapa ${step + 1} de ${stepTitles.length}`}
        />

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-lg">{stepTitles[step]}</CardTitle>
            <CardDescription>
              Preencha apenas com informações reais — usamos exatamente o que você informar.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {step === 0 && (
              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ["fullName", "Nome completo"],
                    ["headline", "Cargo desejado"],
                    ["city", "Cidade"],
                    ["state", "Estado"],
                    ["country", "País"],
                    ["linkedin", "LinkedIn"],
                    ["portfolio", "Portfólio"],
                    ["github", "GitHub"],
                    ["email", "E-mail"],
                    ["phone", "Telefone"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field} className="space-y-2">
                    <Label htmlFor={`p-${field}`}>{label}</Label>
                    <Input
                      id={`p-${field}`}
                      value={profile.personal[field]}
                      onChange={(e) => setPersonal(field, e.target.value)}
                      maxLength={160}
                    />
                  </div>
                ))}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                {profile.experiences.map((exp) => (
                  <div key={exp.id} className="flex items-start justify-between rounded-lg border p-4">
                    <div>
                      <p className="font-medium">
                        {exp.role} — {exp.company}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {exp.startDate} — {exp.current ? "Atual" : exp.endDate}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remover experiência ${exp.role}`}
                      onClick={() =>
                        updateProfile((p) => ({
                          ...p,
                          experiences: p.experiences.filter((e) => e.id !== exp.id),
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                ))}
                <Separator />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Empresa" value={experience.company} onChange={(v) => setExperience({ ...experience, company: v })} />
                  <Field label="Cargo" value={experience.role} onChange={(v) => setExperience({ ...experience, role: v })} />
                  <Field label="Local" value={experience.location} onChange={(v) => setExperience({ ...experience, location: v })} />
                  <div />
                  <Field label="Data inicial" type="month" value={experience.startDate} onChange={(v) => setExperience({ ...experience, startDate: v })} />
                  <Field label="Data final" type="month" value={experience.endDate} onChange={(v) => setExperience({ ...experience, endDate: v })} disabled={experience.current} />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={experience.current}
                    onCheckedChange={(v) => setExperience({ ...experience, current: Boolean(v) })}
                  />
                  Emprego atual
                </label>
                <TextField label="Descrição" value={experience.description} onChange={(v) => setExperience({ ...experience, description: v })} />
                <TextField
                  label="Principais responsabilidades (uma por linha)"
                  value={experience.responsibilities}
                  onChange={(v) => setExperience({ ...experience, responsibilities: v })}
                />
                <TextField
                  label="Resultados alcançados (uma por linha)"
                  value={experience.achievements}
                  onChange={(v) => setExperience({ ...experience, achievements: v })}
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    if (!experience.company || !experience.role) {
                      toast.error("Informe ao menos empresa e cargo.");
                      return;
                    }
                    updateProfile((p) => ({
                      ...p,
                      experiences: [...p.experiences, { ...experience, id: uid("exp") }],
                    }));
                    setExperience({
                      company: "",
                      role: "",
                      location: "",
                      startDate: "",
                      endDate: "",
                      current: false,
                      description: "",
                      responsibilities: "",
                      achievements: "",
                    });
                    toast.success("Experiência adicionada.");
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" aria-hidden />
                  Adicionar experiência
                </Button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                {profile.education.map((ed) => (
                  <div key={ed.id} className="flex items-start justify-between rounded-lg border p-4">
                    <div>
                      <p className="font-medium">
                        {ed.course} — {ed.institution}
                      </p>
                      <p className="text-sm text-muted-foreground">{ed.degree}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remover formação ${ed.course}`}
                      onClick={() =>
                        updateProfile((p) => ({
                          ...p,
                          education: p.education.filter((e) => e.id !== ed.id),
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                ))}
                <Separator />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Instituição" value={education.institution} onChange={(v) => setEducation({ ...education, institution: v })} />
                  <Field label="Curso" value={education.course} onChange={(v) => setEducation({ ...education, course: v })} />
                  <Field label="Grau" value={education.degree} onChange={(v) => setEducation({ ...education, degree: v })} />
                  <div />
                  <Field label="Data inicial" type="month" value={education.startDate} onChange={(v) => setEducation({ ...education, startDate: v })} />
                  <Field label="Data final" type="month" value={education.endDate} onChange={(v) => setEducation({ ...education, endDate: v })} disabled={education.current} />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={education.current}
                    onCheckedChange={(v) => setEducation({ ...education, current: Boolean(v) })}
                  />
                  Em andamento
                </label>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (!education.institution || !education.course) {
                      toast.error("Informe instituição e curso.");
                      return;
                    }
                    updateProfile((p) => ({
                      ...p,
                      education: [...p.education, { ...education, id: uid("edu") }],
                    }));
                    setEducation({
                      institution: "",
                      course: "",
                      degree: "",
                      startDate: "",
                      endDate: "",
                      current: false,
                    });
                    toast.success("Formação adicionada.");
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" aria-hidden />
                  Adicionar formação
                </Button>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h3 className="mb-2 text-sm font-semibold">Competências</h3>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {profile.skills.map((s) => (
                      <Badge key={s.id} variant="secondary" className="gap-2">
                        {s.name}
                        <button
                          type="button"
                          aria-label={`Remover ${s.name}`}
                          onClick={() =>
                            updateProfile((p) => ({
                              ...p,
                              skills: p.skills.filter((x) => x.id !== s.id),
                            }))
                          }
                        >
                          <Trash2 className="h-3 w-3" aria-hidden />
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="sm:col-span-2">
                      <Field label="Competência" value={skill.name} onChange={(v) => setSkill({ ...skill, name: v })} />
                    </div>
                    <div className="space-y-2">
                      <Label>Categoria</Label>
                      <Select
                        value={skill.category}
                        onValueChange={(v) => setSkill({ ...skill, category: v as SkillCategory })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {skillCategories.map((c) => (
                            <SelectItem key={c} value={c}>{c}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Nível</Label>
                      <Select
                        value={skill.level}
                        onValueChange={(v) => setSkill({ ...skill, level: v as Skill["level"] })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["Básico", "Intermediário", "Avançado"].map((l) => (
                            <SelectItem key={l} value={l}>{l}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button
                    className="mt-3"
                    variant="outline"
                    onClick={() => {
                      if (!skill.name.trim()) return;
                      updateProfile((p) => ({
                        ...p,
                        skills: [...p.skills, { ...skill, name: skill.name.trim(), id: uid("skill") }],
                      }));
                      setSkill({ ...skill, name: "" });
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" aria-hidden />
                    Adicionar competência
                  </Button>
                </div>

                <Separator />

                <div>
                  <h3 className="mb-2 text-sm font-semibold">Idiomas</h3>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {profile.languages.map((l) => (
                      <Badge key={l.id} variant="secondary" className="gap-2">
                        {l.language} — {l.level}
                        <button
                          type="button"
                          aria-label={`Remover ${l.language}`}
                          onClick={() =>
                            updateProfile((p) => ({
                              ...p,
                              languages: p.languages.filter((x) => x.id !== l.id),
                            }))
                          }
                        >
                          <Trash2 className="h-3 w-3" aria-hidden />
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <Field label="Idioma" value={language.language} onChange={(v) => setLanguage({ ...language, language: v })} />
                    </div>
                    <div className="space-y-2">
                      <Label>Nível</Label>
                      <Select
                        value={language.level}
                        onValueChange={(v) => setLanguage({ ...language, level: v as Language["level"] })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["Básico", "Intermediário", "Avançado", "Fluente", "Nativo"].map((l) => (
                            <SelectItem key={l} value={l}>{l}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button
                    className="mt-3"
                    variant="outline"
                    onClick={() => {
                      if (!language.language.trim()) return;
                      updateProfile((p) => ({
                        ...p,
                        languages: [...p.languages, { ...language, id: uid("lang") }],
                      }));
                      setLanguage({ language: "", level: "Intermediário" });
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" aria-hidden />
                    Adicionar idioma
                  </Button>
                </div>

                <Separator />

                <div>
                  <h3 className="mb-2 text-sm font-semibold">Certificações</h3>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {profile.certifications.map((c) => (
                      <Badge key={c.id} variant="secondary" className="gap-2">
                        {c.name}
                        <button
                          type="button"
                          aria-label={`Remover ${c.name}`}
                          onClick={() =>
                            updateProfile((p) => ({
                              ...p,
                              certifications: p.certifications.filter((x) => x.id !== c.id),
                            }))
                          }
                        >
                          <Trash2 className="h-3 w-3" aria-hidden />
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Certificação" value={certification.name} onChange={(v) => setCertification({ ...certification, name: v })} />
                    <Field label="Instituição" value={certification.institution} onChange={(v) => setCertification({ ...certification, institution: v })} />
                    <Field label="Data" type="month" value={certification.date} onChange={(v) => setCertification({ ...certification, date: v })} />
                  </div>
                  <Button
                    className="mt-3"
                    variant="outline"
                    onClick={() => {
                      if (!certification.name.trim()) return;
                      updateProfile((p) => ({
                        ...p,
                        certifications: [...p.certifications, { ...certification, id: uid("cert") }],
                      }));
                      setCertification({ name: "", institution: "", date: "" });
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" aria-hidden />
                    Adicionar certificação
                  </Button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Cargo desejado" value={profile.goal.targetRole} onChange={(v) => setGoal("targetRole", v)} />
                  <Field label="Área" value={profile.goal.area} onChange={(v) => setGoal("area", v)} />
                  <div className="space-y-2">
                    <Label>Senioridade</Label>
                    <Select
                      value={profile.goal.seniority}
                      onValueChange={(v) => setGoal("seniority", v)}
                    >
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {seniorities.map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Field
                    label="Anos de experiência"
                    type="number"
                    value={String(profile.goal.yearsOfExperience || "")}
                    onChange={(v) => setGoal("yearsOfExperience", Number(v) || 0)}
                  />
                  <Field label="Localização desejada" value={profile.goal.preferredLocation} onChange={(v) => setGoal("preferredLocation", v)} />
                  <Field label="Pretensão salarial (opcional)" value={profile.goal.salaryExpectation} onChange={(v) => setGoal("salaryExpectation", v)} />
                </div>

                <div className="space-y-2">
                  <Label>Modalidade</Label>
                  <RadioGroup
                    className="flex flex-wrap gap-4"
                    value={profile.goal.workModel}
                    onValueChange={(v) => setGoal("workModel", v)}
                  >
                    {workModels.map((m) => (
                      <label key={m} className="flex items-center gap-2 text-sm">
                        <RadioGroupItem value={m} id={`wm-${m}`} />
                        <span>{m}</span>
                      </label>
                    ))}
                  </RadioGroup>
                </div>

                <TextField
                  label="Resumo profissional"
                  value={profile.goal.bio}
                  onChange={(v) => setGoal("bio", v)}
                />
              </div>
            )}
          </CardContent>
        </Card>

        <div className="mt-6 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
          >
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />
            Voltar
          </Button>
          {step < stepTitles.length - 1 ? (
            <Button onClick={() => setStep((s) => s + 1)}>
              Continuar
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
            </Button>
          ) : (
            <Button onClick={finish}>Finalizar perfil</Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  disabled?: boolean;
}) {
  const id = `f-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `t-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} maxLength={1500} />
    </div>
  );
}
