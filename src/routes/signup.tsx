import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PasswordStrength } from "@/components/password-strength";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Criar conta — Matchfy" },
      {
        name: "description",
        content: "Crie sua conta gratuita e comece a encontrar vagas compatíveis com seu perfil.",
      },
      { property: "og:title", content: "Criar conta — Matchfy" },
      { property: "og:description", content: "Crie sua conta e encontre vagas compatíveis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SignupPage,
});

const schema = z
  .object({
    firstName: z.string().trim().min(2, "Informe seu nome.").max(60),
    lastName: z.string().trim().min(2, "Informe seu sobrenome.").max(60),
    email: z.string().trim().email("E-mail inválido.").max(255),
    password: z
      .string()
      .min(8, "A senha deve ter pelo menos 8 caracteres.")
      .max(72)
      .regex(/[A-Za-z]/, "Inclua ao menos uma letra.")
      .regex(/[0-9]/, "Inclua ao menos um número."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As senhas não coincidem.",
    path: ["confirmPassword"],
  });

function SignupPage() {
  const { signUp } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function set(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setGlobalError(null);
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const key = String(issue.path[0]);
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setLoading(true);
    const result = await signUp({
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setLoading(false);
    if (!result.ok) {
      setGlobalError(result.error ?? "Não foi possível criar a conta.");
      return;
    }
    if (result.needsConfirm) {
      toast.success("Conta criada! Confirme seu e-mail para entrar.");
      void navigate({ to: "/login" });
      return;
    }
    toast.success("Conta criada! Vamos montar seu perfil.");
    void navigate({ to: "/onboarding" });
  }

  const fields = [
    { id: "firstName", label: "Nome", type: "text", autoComplete: "given-name" },
    { id: "lastName", label: "Sobrenome", type: "text", autoComplete: "family-name" },
    { id: "email", label: "E-mail", type: "email", autoComplete: "email" },
    { id: "password", label: "Senha", type: "password", autoComplete: "new-password" },
    {
      id: "confirmPassword",
      label: "Confirmar senha",
      type: "password",
      autoComplete: "new-password",
    },
  ] as const;

  return (
    <AuthShell
      title="Criar conta"
      description="Leva menos de um minuto para começar."
      footer={
        <span>
          Já tem conta?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Entrar
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {globalError && (
          <Alert variant="destructive">
            <AlertDescription>{globalError}</AlertDescription>
          </Alert>
        )}
        {fields.map((field) => (
          <div key={field.id} className="space-y-2">
            <Label htmlFor={field.id}>{field.label}</Label>
            <Input
              id={field.id}
              type={field.type}
              autoComplete={field.autoComplete}
              value={form[field.id]}
              onChange={(e) => set(field.id, e.target.value)}
              aria-invalid={Boolean(errors[field.id])}
              aria-describedby={errors[field.id] ? `${field.id}-error` : undefined}
            />
            {field.id === "password" && form.password.length > 0 && (
              <PasswordStrength password={form.password} />
            )}
            {errors[field.id] && (
              <p id={`${field.id}-error`} className="text-sm text-destructive">
                {errors[field.id]}
              </p>
            )}
          </div>
        ))}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Criando conta..." : "Criar conta"}
        </Button>
      </form>
    </AuthShell>
  );
}
