import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApp } from "@/lib/store";
import {
  deleteAccountCompletely,
  deletePersonalRecords,
  exportPersonalData,
  getPrivacyState,
  updatePrivacyConsents,
} from "@/lib/privacy.functions";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({
    meta: [
      { title: "Configurações — Matchfy" },
      { name: "description", content: "Gerencie sua conta e os dados salvos no navegador." },
      { property: "og:title", content: "Configurações — Matchfy" },
      { property: "og:description", content: "Conta e dados locais do Matchfy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { state, signOut, resetAccountData } = useApp();
  const navigate = useNavigate();
  const account = state.account;
  const loadPrivacy = useServerFn(getPrivacyState);
  const saveConsents = useServerFn(updatePrivacyConsents);
  const runExport = useServerFn(exportPersonalData);
  const runDeleteRecords = useServerFn(deletePersonalRecords);
  const runDeleteAccount = useServerFn(deleteAccountCompletely);

  const [marketingEmails, setMarketingEmails] = useState(false);
  const [productUpdates, setProductUpdates] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void loadPrivacy()
      .then((res) => {
        setMarketingEmails(Boolean(res.consent.marketing_emails));
        setProductUpdates(Boolean(res.consent.product_updates));
        setAiConsent(Boolean(res.consent.ai_processing_consent));
      })
      .catch(() => {});
  }, [loadPrivacy]);

  async function handleSavePrivacy() {
    setBusy("consents");
    try {
      await saveConsents({
        data: {
          marketingEmails,
          productUpdates,
          aiProcessingConsent: aiConsent,
          acceptPolicies: true,
        },
      });
      toast.success("Preferências de privacidade e consentimentos salvos.");
    } catch {
      toast.error("Não foi possível salvar suas preferências.");
    } finally {
      setBusy(null);
    }
  }

  async function handleExportServer() {
    setBusy("export");
    try {
      const payload = await runExport();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "matchfy-dados-lgpd.json";
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Seus dados pessoais foram exportados.");
    } catch {
      toast.error("Não foi possível exportar seus dados agora.");
    } finally {
      setBusy(null);
    }
  }

  async function handleDeleteRecords() {
    setBusy("records");
    try {
      await runDeleteRecords();
      await resetAccountData();
      toast.success("Currículos, entrevistas e históricos foram apagados.");
    } catch {
      toast.error("Não foi possível apagar os registros.");
    } finally {
      setBusy(null);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirm.trim().toUpperCase() !== "EXCLUIR") {
      toast.error('Digite "EXCLUIR" para confirmar a exclusão permanente da conta.');
      return;
    }
    setBusy("account");
    try {
      await runDeleteAccount({ data: { confirm: "EXCLUIR" } });
      await signOut();
      toast.success("Sua conta e seus dados foram excluídos.");
      void navigate({ to: "/", replace: true });
    } catch {
      toast.error("Não foi possível excluir a conta agora.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Configurações</h1>
        <p className="mt-1 text-muted-foreground">Sua conta e seus dados.</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Conta</CardTitle>
          <CardDescription>Dados usados para acessar o Matchfy.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="s-name">Nome</Label>
            <Input
              id="s-name"
              readOnly
              value={`${account?.firstName ?? ""} ${account?.lastName ?? ""}`.trim()}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="s-email">E-mail</Label>
            <Input id="s-email" readOnly value={account?.email ?? ""} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Privacidade e consentimentos (LGPD)</CardTitle>
          <CardDescription>
            Gerencie comunicações, consentimento de IA e seus direitos de titular.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={aiConsent} onCheckedChange={(v) => setAiConsent(Boolean(v))} />
            Autorizo (opt-in) o processamento do meu currículo e contexto por IA. Sem esta
            autorização, os recursos de IA ficam desativados e nenhum dado é enviado para IA.
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={productUpdates}
              onCheckedChange={(v) => setProductUpdates(Boolean(v))}
            />
            Receber avisos importantes sobre minha conta e recursos
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={marketingEmails}
              onCheckedChange={(v) => setMarketingEmails(Boolean(v))}
            />
            Receber novidades e ofertas do Matchfy
          </label>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button size="sm" onClick={() => void handleSavePrivacy()} disabled={busy !== null}>
              {busy === "consents" ? "Salvando..." : "Salvar preferências"}
            </Button>
            <Button asChild variant="link" size="sm" className="px-0">
              <Link to="/privacidade">Política de Privacidade</Link>
            </Button>
            <Button asChild variant="link" size="sm" className="px-0">
              <Link to="/termos">Termos de Uso</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Exportação e exclusão de dados</CardTitle>
          <CardDescription>
            Baixe uma cópia completa dos seus dados ou remova seus registros e conta.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => void handleExportServer()}
              disabled={busy !== null}
            >
              {busy === "export" ? "Exportando..." : "Exportar meus dados (LGPD)"}
            </Button>
            <Button
              variant="outline"
              onClick={() => void handleDeleteRecords()}
              disabled={busy !== null}
            >
              {busy === "records" ? "Apagando..." : "Apagar currículos e históricos"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                void signOut();
                void navigate({ to: "/login", replace: true });
              }}
            >
              Sair da conta
            </Button>
          </div>
          <div className="space-y-2 border-t pt-4">
            <Label htmlFor="delete-confirm" className="text-xs text-muted-foreground">
              Exclusão definitiva da conta: digite EXCLUIR para confirmar.
            </Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id="delete-confirm"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="EXCLUIR"
                className="max-w-[200px]"
              />
              <Button
                variant="destructive"
                onClick={() => void handleDeleteAccount()}
                disabled={busy !== null}
              >
                {busy === "account" ? "Excluindo..." : "Excluir minha conta"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
