import type { Profile } from "./types";

export const emptyProfile: Profile = {
  personal: {
    fullName: "",
    headline: "",
    email: "",
    phone: "",
    city: "",
    state: "",
    country: "Brasil",
    linkedin: "",
    portfolio: "",
    github: "",
  },
  experiences: [],
  education: [],
  skills: [],
  certifications: [],
  languages: [],
  goal: {
    targetRole: "",
    area: "",
    seniority: "",
    workModel: "",
    preferredLocation: "",
    salaryExpectation: "",
    bio: "",
    yearsOfExperience: 0,
  },
  onboardingCompleted: false,
};

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function profileCompletion(profile: Profile): {
  percent: number;
  missing: string[];
} {
  const checks: { label: string; ok: boolean }[] = [
    { label: "Informações pessoais", ok: Boolean(profile.personal.fullName && profile.personal.email) },
    { label: "Contato e localização", ok: Boolean(profile.personal.phone && profile.personal.city) },
    { label: "Links profissionais", ok: Boolean(profile.personal.linkedin || profile.personal.github || profile.personal.portfolio) },
    { label: "Experiência profissional", ok: profile.experiences.length > 0 },
    { label: "Resultados nas experiências", ok: profile.experiences.some((e) => e.achievements.trim().length > 0) },
    { label: "Formação acadêmica", ok: profile.education.length > 0 },
    { label: "Competências", ok: profile.skills.length >= 3 },
    { label: "Idiomas", ok: profile.languages.length > 0 },
    { label: "Certificações", ok: profile.certifications.length > 0 },
    { label: "Objetivo profissional", ok: Boolean(profile.goal.targetRole && profile.goal.seniority) },
    { label: "Resumo profissional", ok: profile.goal.bio.trim().length > 40 },
  ];
  const done = checks.filter((c) => c.ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}
