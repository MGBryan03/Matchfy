import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PasswordStrength } from "@/components/password-strength";
import { useApp } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import { parseRecoveryLink, validateNewPassword } from "@/lib/auth-recovery";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — Matchfy" },
      { name: "description", content: "Defina uma nova senha para sua conta Matchfy." },
      { property: "og:title", content: "Redefinir senha — Matchfy" },
      { property: "og:description", content: "Defina uma nova senha para sua conta Matchfy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

type Phase = "checking" | "ready" | "expired" | "done";

function ResetPasswordPage() {
  const { updatePassword, signOut } = useApp();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>("checking");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const link = parseRecoveryLink(window.location.hash, window.location.search);
    if (link.kind === "error") {
      setLinkError(link.message);
      setPhase("expired");
      return;
    }
    // O link só é válido com uma sessão de recuperação real do Supabase.
    const check = async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session) setPhase("ready");
    };
    void check();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session) {
        setPhase((current) => (current === "done" ? current : "ready"));
      }
    });
    const timer = window.setTimeout(() => {
      if (active) setPhase((current) => (current === "checking" ? "expired" : current));
    }, 4000);
    return () => {
      active = false;
      window.clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const invalid = validateNewPassword(password, confirmation);
    if (invalid) {
      setError(invalid);
      return;
    }
    setLoading(true);
    const result = await updatePassword(password);
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível redefinir a senha.");
      if (/expirado|inválido/i.test(result.error ?? "")) setPhase("expired");
      return;
    }
    setPhase("done");
    toast.success("Senha redefinida. Entre com a nova senha.");
    await signOut();
    void navigate({ to: "/login", replace: true });
  }

  return (
    <AuthShell
      title="Redefinir senha"
      description="Defina uma nova senha para acessar sua conta."
      footer={
        <Link to="/login" className="font-medium text-primary hover:underline">
          Voltar para o login
        </Link>
      }
    >
      {phase === "checking" && (
        <Alert>
          <AlertTitle>Validando seu link…</AlertTitle>
          <AlertDescription>Confirmando a sessão de recuperação.</AlertDescription>
        </Alert>
      )}
      {phase === "expired" && (
        <div className="space-y-4">
          <Alert variant="destructive">
            <AlertTitle>Link expirado ou inválido</AlertTitle>
            <AlertDescription>
              {linkError ??
                "Não encontramos uma sessão de recuperação válida. O link pode ter expirado ou já ter sido usado."}
            </AlertDescription>
          </Alert>
          <Button asChild className="w-full">
            <Link to="/forgot-password">Solicitar novo link</Link>
          </Button>
        </div>
      )}
      {(phase === "ready" || phase === "done") && (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="new-password">Nova senha</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <PasswordStrength password={password} />
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirmar nova senha</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading || phase === "done"}>
            {loading ? "Salvando..." : "Redefinir senha"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
