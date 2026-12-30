/**
 * Health check público e mínimo: não expõe valores de segredos, apenas
 * presença de configuração (booleanos) e estado do processo.
 */
import { createFileRoute } from "@tanstack/react-router";

function health() {
  return {
    status: "ok" as const,
    service: "matchfy",
    time: new Date().toISOString(),
    checks: {
      databaseConfigured: Boolean(
        process.env["SUPABASE_URL"] && process.env["SUPABASE_PUBLISHABLE_KEY"],
      ),
      aiConfigured: Boolean(process.env["LOVABLE_API_KEY"]),
      stripeConfigured: Boolean(
        process.env["STRIPE_SECRET_KEY"] && process.env["STRIPE_WEBHOOK_SECRET"],
      ),
      jobSyncCronConfigured: Boolean(process.env["CRON_SYNC_SECRET"]),
      recruitBackendActivated: false,
    },
  };
}

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => Response.json(health(), { headers: { "cache-control": "no-store" } }),
      HEAD: async () =>
        new Response(null, { status: 200, headers: { "cache-control": "no-store" } }),
    },
  },
});
