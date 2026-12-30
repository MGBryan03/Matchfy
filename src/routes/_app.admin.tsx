import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ShieldCheck, RefreshCw, Users, MessageSquare, CreditCard } from "lucide-react";
import {
  adminCheck,
  adminGetOverview,
  adminListFeedback,
  adminListUsers,
  adminResetUsage,
  adminSetSubscription,
  adminToggleJobSync,
  type AdminUserRow,
} from "@/lib/admin.functions";
import { PLANS, formatBRL, type PlanCode } from "@/lib/plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_app/admin")({
  head: () => ({
    meta: [
      { title: "Painel Administrativo — Matchfy" },
      { name: "description", content: "Gestão de usuários, assinaturas e suporte do Matchfy." },
      { property: "og:title", content: "Painel Administrativo — Matchfy" },
      {
        property: "og:description",
        content: "Gestão de usuários, assinaturas e suporte do Matchfy.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

const STATUS_LABEL: Record<string, string> = {
  active: "Ativo",
  canceled: "Desativado",
  past_due: "Pagamento pendente",
  suspended: "Suspenso",
};

function AdminPage() {
  const { data: check, isLoading: checking } = useQuery({
    queryKey: ["admin-check"],
    queryFn: () => adminCheck(),
  });

  if (checking) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!check?.isAdmin) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
            Acesso restrito
          </CardTitle>
          <CardDescription>Esta área é exclusiva do administrador do Matchfy.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return <AdminPanel />;
}

function AdminPanel() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => adminListUsers(),
  });
  const feedbackQuery = useQuery({
    queryKey: ["admin-feedback"],
    queryFn: () => adminListFeedback(),
  });
  const overviewQuery = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => adminGetOverview(),
  });

  const users = usersQuery.data?.users ?? [];
  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    return !q || u.email.toLowerCase().includes(q) || u.name.toLowerCase().includes(q);
  });

  const totals = {
    users: users.length,
    paying: users.filter((u) => u.plan !== "free" && u.status === "active").length,
    canceled: users.filter((u) => u.status === "canceled").length,
  };
  const ov = overviewQuery.data;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Painel Administrativo</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie usuários, confirme pagamentos e acompanhe o suporte.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Usuários" value={String(totals.users)} />
        <StatCard icon={CreditCard} label="Assinantes ativos" value={String(totals.paying)} />
        <StatCard icon={RefreshCw} label="Cancelamentos" value={String(totals.canceled)} />
        <StatCard
          icon={CreditCard}
          label="Receita confirmada (30d)"
          value={ov?.stripeConfigured ? formatBRL(ov.confirmedRevenueCents) : "Stripe indisponível"}
        />
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Usuários e planos</TabsTrigger>
          <TabsTrigger value="ops">Operação & IA</TabsTrigger>
          <TabsTrigger value="security">Segurança & Auditoria</TabsTrigger>
          <TabsTrigger value="feedback">Suporte e sugestões</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <Input
              placeholder="Buscar por e-mail ou nome…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-sm"
              aria-label="Buscar usuário"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => void usersQuery.refetch()}
              disabled={usersQuery.isFetching}
            >
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
              Atualizar
            </Button>
          </div>

          {usersQuery.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Plano</TableHead>
                    <TableHead>Ciclo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Uso</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((u) => (
                    <UserRow
                      key={u.userId}
                      user={u}
                      onChanged={() =>
                        void queryClient.invalidateQueries({ queryKey: ["admin-users"] })
                      }
                    />
                  ))}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        Nenhum usuário encontrado.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="ops" className="mt-4 grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Consumo de IA (30 dias)</CardTitle>
              <CardDescription>Chamadas registradas, falhas e custo estimado.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {!ov?.aiHasData ? (
                <p className="text-muted-foreground">
                  Sem chamadas de IA registradas nos últimos 30 dias. Nenhuma métrica é estimada sem
                  registro real.
                </p>
              ) : (
                <>
                  <p>
                    Chamadas de IA: <strong>{ov.aiCalls30d}</strong> · Falhas:{" "}
                    <strong>{ov.aiErrors30d}</strong> ({ov.aiErrorRatePercent}%)
                  </p>
                  <p>
                    Tokens: <strong>{ov.aiInputTokens30d.toLocaleString("pt-BR")}</strong> entrada ·{" "}
                    <strong>{ov.aiOutputTokens30d.toLocaleString("pt-BR")}</strong> saída
                  </p>
                  <p>
                    Custo registrado: <strong>US$ {ov.aiCostUsd30d.toFixed(4)}</strong>
                  </p>
                  <ul className="space-y-1 border-t pt-2 text-xs text-muted-foreground">
                    {ov.aiByEndpoint.map((e) => (
                      <li key={e.endpoint}>
                        {e.endpoint}: {e.calls} chamada(s), {e.errors} falha(s), US${" "}
                        {e.costUsd.toFixed(4)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="border-t pt-2 text-xs text-muted-foreground">
                Pagamentos confirmados (30d): {ov?.paymentsCount30d ?? 0} · Integração Stripe:{" "}
                {ov?.stripeConfigured ? "Configurada" : "Indisponível (aguardando ativação)"}
              </p>
              {(ov?.paymentEvents ?? []).length > 0 && (
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {(ov?.paymentEvents ?? []).slice(0, 5).map((e, i) => (
                    <li key={`${e.event_type}-${i}`}>
                      Webhook {e.event_type}: {e.status}
                    </li>
                  ))}
                </ul>
              )}
              {(ov?.jobReports ?? []).length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Denúncias de vagas aguardando moderação: <strong>{ov?.jobReports.length}</strong>{" "}
                  (detalhes em Suporte).
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sincronização de vagas</CardTitle>
              <CardDescription>Estado atual do agendador automático a cada 2h.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                Status:{" "}
                <Badge variant={ov?.jobSync?.paused ? "secondary" : "default"}>
                  {ov?.jobSync?.paused ? "Pausada" : "Ativa"}
                </Badge>
              </p>
              <p className="text-xs text-muted-foreground">
                Última execução:{" "}
                {ov?.jobSync?.last_run_at
                  ? new Date(ov.jobSync.last_run_at).toLocaleString("pt-BR")
                  : "Ainda não executada"}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await adminToggleJobSync({ data: { paused: !ov?.jobSync?.paused } });
                    toast.success(
                      ov?.jobSync?.paused ? "Sincronização retomada." : "Sincronização pausada.",
                    );
                    void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
                  } catch {
                    toast.error("Não foi possível alterar o estado da sincronização.");
                  }
                }}
              >
                {ov?.jobSync?.paused ? "Retomar sincronização" : "Pausar sincronização"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="mt-4 grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Eventos de segurança</CardTitle>
              <CardDescription>
                Bloqueios de SSRF, assinaturas inválidas e acessos negados.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(ov?.securityEvents ?? []).length === 0 ? (
                <p className="text-muted-foreground">Nenhum evento de segurança registrado.</p>
              ) : (
                (ov?.securityEvents ?? []).slice(0, 15).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between border-b pb-1.5">
                    <span>
                      <strong>{ev.event_type}</strong> · {ev.endpoint}
                    </span>
                    <Badge variant="outline">{ev.severity}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Auditoria administrativa</CardTitle>
              <CardDescription>
                Alterações de plano, uso e sincronização registradas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(ov?.auditLogs ?? []).length === 0 ? (
                <p className="text-muted-foreground">
                  Nenhuma ação administrativa registrada ainda.
                </p>
              ) : (
                (ov?.auditLogs ?? []).slice(0, 15).map((log) => (
                  <div key={log.id} className="flex items-center justify-between border-b pb-1.5">
                    <span>
                      <strong>{log.action}</strong>
                    </span>
                    <span className="text-muted-foreground">
                      {new Date(log.created_at).toLocaleString("pt-BR")}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="feedback" className="mt-4 flex flex-col gap-3">
          {feedbackQuery.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (feedbackQuery.data?.feedback ?? []).length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma mensagem de suporte ou sugestão até agora.
              </CardContent>
            </Card>
          ) : (
            (feedbackQuery.data?.feedback ?? []).map((f) => (
              <Card key={f.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={f.type === "sugestao" ? "secondary" : "default"}>
                      {f.type === "sugestao" ? "Sugestão de melhoria" : "Contato"}
                    </Badge>
                    <CardTitle className="text-base">{f.subject}</CardTitle>
                  </div>
                  <CardDescription>
                    {f.user_email ?? "Usuário"} · {new Date(f.created_at).toLocaleString("pt-BR")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex gap-2 text-sm">
                  <MessageSquare
                    className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                  <p className="whitespace-pre-wrap">{f.message}</p>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardDescription>{label}</CardDescription>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

function UserRow({ user, onChanged }: { user: AdminUserRow; onChanged: () => void }) {
  const [plan, setPlan] = useState<PlanCode>(user.plan);
  const [cycle, setCycle] = useState<"monthly" | "yearly">(
    user.billingCycle === "yearly" ? "yearly" : "monthly",
  );
  const [status, setStatus] = useState<"active" | "canceled" | "past_due">(
    user.status === "canceled" || user.status === "past_due" ? user.status : "active",
  );
  const [saving, setSaving] = useState(false);

  const dirty = plan !== user.plan || cycle !== user.billingCycle || status !== user.status;

  const save = async () => {
    setSaving(true);
    try {
      await adminSetSubscription({
        data: { userId: user.userId, plan, billingCycle: cycle, status },
      });
      toast.success(
        status === "active"
          ? `Plano ${PLANS[plan].name} ativado para ${user.email}.`
          : status === "past_due"
            ? `Pagamento de ${user.email} marcado como pendente.`
            : `Plano de ${user.email} desativado.`,
      );
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };

  const resetUsage = async () => {
    setSaving(true);
    try {
      await adminResetUsage({ data: { userId: user.userId } });
      toast.success(`Uso do mês zerado para ${user.email}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível zerar o uso.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <TableRow>
      <TableCell>
        <div className="flex flex-col">
          <span className="font-medium">{user.name}</span>
          <span className="text-xs text-muted-foreground">{user.email}</span>
          <span className="text-xs text-muted-foreground">
            Desde {new Date(user.createdAt).toLocaleDateString("pt-BR")}
          </span>
        </div>
      </TableCell>
      <TableCell>
        <Select value={plan} onValueChange={(v) => setPlan(v as PlanCode)}>
          <SelectTrigger className="w-32" aria-label="Plano">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="free">Free</SelectItem>
            <SelectItem value="premium">Premium</SelectItem>
            <SelectItem value="pro">Pro</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        <Select value={cycle} onValueChange={(v) => setCycle(v as "monthly" | "yearly")}>
          <SelectTrigger className="w-28" aria-label="Ciclo de cobrança">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="monthly">Mensal</SelectItem>
            <SelectItem value="yearly">Anual</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        <Select
          value={status}
          onValueChange={(v) => setStatus(v as "active" | "canceled" | "past_due")}
        >
          <SelectTrigger className="w-44" aria-label="Status da assinatura">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Ativo (pago)</SelectItem>
            <SelectItem value="past_due">Pagamento pendente</SelectItem>
            <SelectItem value="canceled">Desativado</SelectItem>
          </SelectContent>
        </Select>
        <p className="mt-1 text-xs text-muted-foreground">
          Atual: {STATUS_LABEL[user.status] ?? user.status}
          {user.currentPeriodEnd
            ? ` · até ${new Date(user.currentPeriodEnd).toLocaleDateString("pt-BR")}`
            : ""}
        </p>
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">
        {user.resumes} currículos · {user.applications} candidaturas · {user.interviews} entrevistas
      </TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-2">
          <Button size="sm" onClick={() => void save()} disabled={!dirty || saving}>
            Salvar
          </Button>
          <Button size="sm" variant="outline" onClick={() => void resetUsage()} disabled={saving}>
            Zerar uso
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
