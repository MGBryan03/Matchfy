import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BadgeDollarSign, Copy, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProStrategy } from "@/components/pro-strategy";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useApp } from "@/lib/store";
import { useStrategies } from "@/lib/strategies";
import { generateCareerStrategy } from "@/lib/stage5.functions";
import { salaryValid, type Strategy } from "@/lib/stage5";
import { seniorities } from "@/lib/stage4";
const salarySchema = z.object({
  min: z.number().positive(),
  max: z.number().positive(),
  ask: z.number().positive(),
  positioning: z.string(),
  negotiation: z.array(z.string()),
  answer: z.string(),
  rationale: z.string(),
});
const money = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
export const Route = createFileRoute("/_app/salary-intelligence")({
  head: () => ({
    meta: [
      { title: "Salary Intelligence — Matchfy" },
      {
        name: "description",
        content: "Estime sua faixa salarial e prepare uma resposta sobre pretensão salarial.",
      },
      { property: "og:title", content: "Salary Intelligence — Matchfy" },
      {
        property: "og:description",
        content: "Estimativas salariais e argumentos para negociação.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SalaryPage,
});
function SalaryPage() {
  const { state } = useApp();
  const saved = useStrategies("salary");
  const generate = useServerFn(generateCareerStrategy);
  const [role, setRole] = useState(state.profile.goal.targetRole);
  const [seniority, setSeniority] = useState<string>(state.profile.goal.seniority || "Pleno");
  const [location, setLocation] = useState(state.profile.personal.city);
  const [experience, setExperience] = useState(String(state.profile.goal.yearsOfExperience || 0));
  const [active, setActive] = useState<Strategy | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  async function estimate() {
    setBusy(true);
    try {
      const input = {
        role: role.trim(),
        seniority,
        location: location.trim(),
        experience: Number(experience),
      };
      const result = await generate({ data: { kind: "salary", facts: JSON.stringify(input) } });
      if (!result.ok) throw new Error(result.error);
      const salary = salarySchema.parse(JSON.parse(result.output));
      if (!salaryValid(salary)) throw new Error("A IA retornou uma faixa inconsistente.");
      const draft = await saved.save(`${role} · ${seniority}`, { salaryInput: input, salary });
      setActive(draft);
      setAnswer(salary.answer);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar a estimativa.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-3xl font-bold">
          <BadgeDollarSign className="h-7 w-7 shrink-0 text-primary" />
          Salary Intelligence
        </h1>
        <p className="mt-2 text-muted-foreground">
          Uma faixa estimada para negociar com mais clareza.
        </p>
      </header>
      <ProStrategy
        feature="SALARY_INTELLIGENCE"
        benefits={[
          "Faixa estimada por cargo, senioridade e localização",
          "Posicionamento do seu perfil e argumentos de negociação",
          "Respostas sobre pretensão salarial editáveis e salvas",
        ]}
      >
        <form
          className="space-y-5 border-y py-6"
          onSubmit={(e) => {
            e.preventDefault();
            void estimate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              Cargo
              <Input
                required
                value={role}
                maxLength={200}
                onChange={(e) => setRole(e.target.value)}
              />
            </label>
            <div className="space-y-2 text-sm font-medium">
              <p>Senioridade</p>
              <Select value={seniority} onValueChange={setSeniority}>
                <SelectTrigger aria-label="Senioridade">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {seniorities.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="space-y-2 text-sm font-medium">
              Localização
              <Input
                required
                value={location}
                maxLength={200}
                onChange={(e) => setLocation(e.target.value)}
              />
            </label>
            <label className="space-y-2 text-sm font-medium">
              Experiência (anos)
              <Input
                type="number"
                required
                min={0}
                max={60}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
              />
            </label>
          </div>
          <p className="text-sm text-muted-foreground">
            Estimativa heurística da IA em reais por mês, bruta. Não é uma pesquisa salarial
            verificada nem garantia de oferta. CLT, PJ, benefícios e escopo podem alterar os
            valores.
          </p>
          <Button disabled={busy || !role.trim() || !location.trim()} type="submit">
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Quanto você poderia pedir?
          </Button>
        </form>
        {active?.data.salary && (
          <section className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="border-l-4 border-primary bg-accent p-5">
                <p className="text-sm font-semibold">Faixa estimada · bruto mensal</p>
                <p className="mt-2 text-2xl font-bold">
                  {money(active.data.salary.min)} – {money(active.data.salary.max)}
                </p>
              </div>
              <div className="border-l-4 border-success bg-secondary p-5">
                <p className="text-sm font-semibold">Quanto você poderia pedir? · Estimativa</p>
                <p className="mt-2 text-2xl font-bold">{money(active.data.salary.ask)}</p>
              </div>
            </div>
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">Posicionamento do perfil</h2>
              <p className="text-sm leading-relaxed">{active.data.salary.positioning}</p>
              <p className="text-sm text-muted-foreground">{active.data.salary.rationale}</p>
            </section>
            <section>
              <h2 className="mb-3 text-xl font-semibold">Estratégia de negociação</h2>
              <ul className="list-disc space-y-2 pl-5 text-sm">
                {active.data.salary.negotiation.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </section>
            <section className="space-y-3 border-t pt-5">
              <h2 className="text-xl font-semibold">Como responder sobre pretensão salarial</h2>
              <Textarea
                aria-label="Resposta sobre pretensão salarial"
                rows={6}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(answer)
                      .then(() => toast.success("Resposta copiada."))
                      .catch(() => toast.error("Não foi possível copiar."))
                  }
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copiar
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => {
                    if (!active.data.salary) return;
                    setBusy(true);
                    void saved
                      .save(
                        active.title,
                        { ...active.data, salary: { ...active.data.salary, answer } },
                        active.id,
                      )
                      .then(setActive)
                      .then(() => toast.success("Resposta salva."))
                      .catch(() => toast.error("Não foi possível salvar."))
                      .finally(() => setBusy(false));
                  }}
                >
                  <Save className="mr-2 h-4 w-4" />
                  Salvar
                </Button>
              </div>
            </section>
          </section>
        )}
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Estimativas salvas</h2>
          {saved.isLoading ? (
            <LoadingState />
          ) : saved.isError ? (
            <ErrorState onRetry={() => void saved.refetch()} />
          ) : !saved.data?.length ? (
            <EmptyState
              title="Nenhuma estimativa ainda"
              description="Informe o cargo e seu contexto profissional para preparar sua negociação."
            />
          ) : (
            saved.data.map((s) => (
              <article
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
              >
                <div>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    Estimativa · {s.data.salaryInput?.location} ·{" "}
                    {new Date(s.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    setActive(s);
                    setAnswer(s.data.salary?.answer ?? "");
                  }}
                >
                  Abrir
                </Button>
              </article>
            ))
          )}
        </section>
      </ProStrategy>
    </div>
  );
}
