import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Bell, CheckCheck, Copy, Gift, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useApp } from "@/lib/store";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATIONS_KEY,
  NOTIFICATION_PREFS_KEY,
  markAllRead,
  markRead,
  parseNotificationPreferences,
  parseNotifications,
  unreadCount,
  type AppNotification,
  type NotificationCategory,
  type NotificationChannel,
  type NotificationPreferences,
} from "@/lib/notifications";
import {
  POINTS_RULES,
  badgesFor,
  computePoints,
  levelForPoints,
  referralCodeFor,
  referralRewardEligibility,
} from "@/lib/gamification";

export const Route = createFileRoute("/_app/notificacoes")({
  head: () => ({
    meta: [
      { title: "Notificações e progresso — Matchfy" },
      {
        name: "description",
        content: "Central de notificações, preferências, pontos e código de indicação.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: NotificacoesPage,
});

function NotificacoesPage() {
  const { state } = useApp();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);

  useEffect(() => {
    setItems(parseNotifications(localStorage.getItem(NOTIFICATIONS_KEY)));
    setPrefs(parseNotificationPreferences(localStorage.getItem(NOTIFICATION_PREFS_KEY)));
  }, []);

  const saveItems = (next: AppNotification[]) => {
    setItems(next);
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
  };
  const savePrefs = (next: NotificationPreferences) => {
    setPrefs(next);
    localStorage.setItem(NOTIFICATION_PREFS_KEY, JSON.stringify(next));
  };

  const counters = useMemo(() => {
    const p = state.profile;
    const checks = [
      p.personal.fullName,
      p.goal.targetRole,
      p.experiences.length > 0,
      p.skills.length > 0,
      p.education.length > 0,
    ];
    return {
      profileCompletePercent: Math.round((checks.filter(Boolean).length / checks.length) * 100),
      resumesCreated: state.resumes.length,
      applicationsSent: state.applications.length,
      interviewsCompleted: 0,
      jobsSaved: state.savedJobs.length,
      jobAlertsCreated: 0,
    };
  }, [state]);
  const points = computePoints(counters);
  const level = levelForPoints(points);
  const referral = state.account ? referralCodeFor(state.account.id) : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Bell className="h-6 w-6 text-primary" aria-hidden /> Notificações
        </h1>
        <p className="text-sm text-muted-foreground">
          Central in-app e suas preferências. E-mail/push só serão enviados quando houver provedor
          configurado.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">
                Central{" "}
                {unreadCount(items) > 0 && (
                  <Badge className="ml-1">{unreadCount(items)} nova(s)</Badge>
                )}
              </CardTitle>
              <CardDescription>Alertas e avisos aparecem aqui.</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => saveItems(markAllRead(items))}
              disabled={items.length === 0}
            >
              <CheckCheck className="mr-1.5 h-4 w-4" aria-hidden /> Marcar lidas
            </Button>
          </CardHeader>
          <CardContent>
            {items.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                <p>Nenhuma notificação ainda.</p>
                <Button asChild variant="link">
                  <Link to="/job-alerts">Criar um alerta de vagas</Link>
                </Button>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((n) => (
                  <li
                    key={n.id}
                    className={`rounded-md border p-3 text-sm ${n.readAt ? "opacity-70" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">{n.title}</p>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {new Date(n.createdAt).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                    {n.body && <p className="mt-1 text-muted-foreground">{n.body}</p>}
                    <div className="mt-2 flex gap-2">
                      {n.href && (
                        <Button asChild size="sm" variant="outline">
                          <a href={n.href}>Abrir</a>
                        </Button>
                      )}
                      {!n.readAt && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => saveItems(markRead(items, n.id))}
                        >
                          Marcar como lida
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Preferências</CardTitle>
            <CardDescription>Salvas neste aparelho por enquanto.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <p className="text-sm font-medium">Canais</p>
              {(
                [
                  ["in_app", "No aplicativo"],
                  ["email", "E-mail (quando houver provedor)"],
                  ["push", "Push (quando houver provedor)"],
                ] as [NotificationChannel, string][]
              ).map(([channel, label]) => (
                <label key={channel} className="flex items-center justify-between gap-3 text-sm">
                  {label}
                  <Switch
                    checked={prefs.channels[channel]}
                    onCheckedChange={(v) =>
                      savePrefs({ ...prefs, channels: { ...prefs.channels, [channel]: v } })
                    }
                    aria-label={label}
                  />
                </label>
              ))}
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Categorias</p>
              {NOTIFICATION_CATEGORIES.map((cat) => (
                <label key={cat.code} className="flex items-center justify-between gap-3 text-sm">
                  {cat.label}
                  <Switch
                    checked={prefs.categories[cat.code]}
                    onCheckedChange={(v) =>
                      savePrefs({
                        ...prefs,
                        categories: { ...prefs.categories, [cat.code as NotificationCategory]: v },
                      })
                    }
                    aria-label={cat.label}
                  />
                </label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Resumo de alertas de vagas</Label>
                <Select
                  value={prefs.jobAlertDigest}
                  onValueChange={(v) =>
                    savePrefs({
                      ...prefs,
                      jobAlertDigest: v as NotificationPreferences["jobAlertDigest"],
                    })
                  }
                >
                  <SelectTrigger aria-label="Resumo de alertas">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="instant">Imediato</SelectItem>
                    <SelectItem value="daily">Diário</SelectItem>
                    <SelectItem value="weekly">Semanal</SelectItem>
                    <SelectItem value="off">Desligado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quiet-start">Silêncio a partir de (opcional)</Label>
                <Input
                  id="quiet-start"
                  type="time"
                  value={prefs.quietHours?.start ?? ""}
                  onChange={(e) =>
                    savePrefs({
                      ...prefs,
                      quietHours: e.target.value
                        ? { start: e.target.value, end: prefs.quietHours?.end ?? "07:00" }
                        : null,
                    })
                  }
                />
              </div>
              {prefs.quietHours && (
                <div className="space-y-1.5">
                  <Label htmlFor="quiet-end">Silêncio até</Label>
                  <Input
                    id="quiet-end"
                    type="time"
                    value={prefs.quietHours.end}
                    onChange={(e) =>
                      savePrefs({
                        ...prefs,
                        quietHours: {
                          start: prefs.quietHours?.start ?? "22:00",
                          end: e.target.value || "07:00",
                        },
                      })
                    }
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="h-4 w-4 text-primary" aria-hidden /> Seu progresso
            </CardTitle>
            <CardDescription>
              Pontos informativos a partir da sua atividade real — sem recompensa ou ranking ativo.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm">
                Nível {level.level} · <strong>{level.name}</strong> — {points} pontos
              </p>
              <Progress
                value={level.progressPercent}
                className="mt-2"
                aria-label="Progresso para o próximo nível"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {level.nextLevel
                  ? `Faltam ${level.pointsToNext} pontos para ${level.nextLevel.name}.`
                  : "Nível máximo atual."}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {badgesFor(counters).map((b) => (
                <Badge key={b.code} variant={b.earned ? "default" : "outline"} title={b.hint}>
                  {b.label}
                  {b.earned ? "" : " (pendente)"}
                </Badge>
              ))}
            </div>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {POINTS_RULES.map((r) => (
                <li key={r.code}>
                  {r.label}: {r.pointsPerUnit} pts/{r.unit}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Gift className="h-4 w-4 text-primary" aria-hidden /> Indicação
            </CardTitle>
            <CardDescription>{referralRewardEligibility().reason}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {referral ? (
              <div className="flex gap-2">
                <Input readOnly value={referral} aria-label="Seu código de indicação" />
                <Button
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard?.writeText(referral);
                    toast.success("Código copiado.");
                  }}
                >
                  <Copy className="mr-1.5 h-4 w-4" aria-hidden /> Copiar
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Entre na sua conta para ver seu código.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Quando uma campanha for aprovada, as regras e recompensas serão publicadas antes de
              qualquer benefício valer.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
