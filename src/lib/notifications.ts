/**
 * Central de notificações in-app + preferências (helpers puros, local-first).
 * Sem provedor de e-mail/push configurado, nada é enviado para fora do app:
 * as preferências já modelam os canais para quando houver provedor.
 */
export const NOTIFICATION_CATEGORIES = [
  { code: "job_alerts", label: "Alertas de vagas compatíveis" },
  { code: "application_updates", label: "Atualizações de candidaturas" },
  { code: "interview_reminders", label: "Lembretes de entrevista" },
  { code: "billing", label: "Assinatura e pagamentos" },
  { code: "product_updates", label: "Novidades do Matchfy" },
  { code: "marketing", label: "Ofertas e marketing" },
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]["code"];
export type NotificationChannel = "in_app" | "email" | "push";

export interface NotificationPreferences {
  channels: Record<NotificationChannel, boolean>;
  categories: Record<NotificationCategory, boolean>;
  /** Horário de silêncio local "HH:MM"–"HH:MM"; null desativa. */
  quietHours: { start: string; end: string } | null;
  /** Frequência de resumo de alertas de vagas. */
  jobAlertDigest: "instant" | "daily" | "weekly" | "off";
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  channels: { in_app: true, email: true, push: false },
  categories: {
    job_alerts: true,
    application_updates: true,
    interview_reminders: true,
    billing: true,
    product_updates: true,
    marketing: false,
  },
  quietHours: null,
  jobAlertDigest: "daily",
};

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  href?: string | undefined;
  createdAt: string;
  readAt: string | null;
  /** Chave de deduplicação (ex.: alerta+vaga). */
  dedupeKey?: string | undefined;
}

function minutesOf(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? h * 60 + min : null;
}

export function isInQuietHours(prefs: NotificationPreferences, at: Date): boolean {
  if (!prefs.quietHours) return false;
  const start = minutesOf(prefs.quietHours.start);
  const end = minutesOf(prefs.quietHours.end);
  if (start == null || end == null || start === end) return false;
  const now = at.getHours() * 60 + at.getMinutes();
  return start < end ? now >= start && now < end : now >= start || now < end;
}

/**
 * Decide se notifica num canal. Billing nunca é silenciado por quiet hours
 * (aviso de pagamento), mas respeita desligar a categoria/canal.
 */
export function shouldNotify(
  prefs: NotificationPreferences,
  category: NotificationCategory,
  channel: NotificationChannel,
  at: Date = new Date(),
): boolean {
  if (!prefs.channels[channel] || !prefs.categories[category]) return false;
  if (category === "job_alerts" && prefs.jobAlertDigest === "off") return false;
  if (channel !== "in_app" && category !== "billing" && isInQuietHours(prefs, at)) return false;
  return true;
}

export function addNotification(
  list: AppNotification[],
  next: AppNotification,
  cap = 200,
): AppNotification[] {
  if (next.dedupeKey && list.some((n) => n.dedupeKey === next.dedupeKey)) return list;
  return [next, ...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, cap);
}

export function unreadCount(list: AppNotification[]): number {
  return list.filter((n) => !n.readAt).length;
}

export function markRead(list: AppNotification[], id: string, at = new Date()): AppNotification[] {
  return list.map((n) => (n.id === id && !n.readAt ? { ...n, readAt: at.toISOString() } : n));
}

export function markAllRead(list: AppNotification[], at = new Date()): AppNotification[] {
  return list.map((n) => (n.readAt ? n : { ...n, readAt: at.toISOString() }));
}

export const NOTIFICATIONS_KEY = "matchfy:notifications:v1";
export const NOTIFICATION_PREFS_KEY = "matchfy:notification-prefs:v1";

export function parseNotifications(raw: string | null): AppNotification[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is AppNotification =>
        typeof n === "object" &&
        n !== null &&
        typeof (n as AppNotification).id === "string" &&
        typeof (n as AppNotification).title === "string",
    );
  } catch {
    return [];
  }
}

export function parseNotificationPreferences(raw: string | null): NotificationPreferences {
  if (!raw) return DEFAULT_NOTIFICATION_PREFERENCES;
  try {
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      channels: { ...DEFAULT_NOTIFICATION_PREFERENCES.channels, ...(parsed.channels ?? {}) },
      categories: { ...DEFAULT_NOTIFICATION_PREFERENCES.categories, ...(parsed.categories ?? {}) },
      quietHours: parsed.quietHours ?? null,
      jobAlertDigest: parsed.jobAlertDigest ?? DEFAULT_NOTIFICATION_PREFERENCES.jobAlertDigest,
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFERENCES;
  }
}
