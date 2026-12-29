import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Plus, Pencil, Trash2, CheckCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { HunterFilterFields } from "@/components/hunter-filters";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useApp } from "@/lib/store";
import { useSubscription } from "@/lib/subscription";
import { emptyHunterFilters, type HunterFilters } from "@/lib/stage4";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_app/job-alerts")({ head: () => ({ meta: [{ title: "Alertas inteligentes de vagas — Matchfy" }, { name: "description", content: "Receba oportunidades acima do seu match mínimo no Matchfy." }, { property: "og:title", content: "Alertas inteligentes de vagas — Matchfy" }, { property: "og:description", content: "Gerencie preferências e acompanhe o histórico de novas oportunidades." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }), component: JobAlertsPage });

function JobAlertsPage() {
  const { state } = useApp();
  const { subscription, promptUpgrade } = useSubscription();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [filters, setFilters] = useState<HunterFilters>(emptyHunterFilters);
  const [threshold, setThreshold] = useState(75);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("active");
  const query = useQuery({ queryKey: ["job-alerts", state.account?.id], enabled: !!state.account, queryFn: async () => {
    const [rules, events] = await Promise.all([supabase.from("job_alerts").select("*").eq("user_id", state.account?.id ?? "").order("created_at", { ascending: false }), supabase.from("job_alert_events").select("*").eq("user_id", state.account?.id ?? "").order("created_at", { ascending: false }).limit(200)]);
    if (rules.error || events.error) throw rules.error ?? events.error;
    return { rules: rules.data ?? [], events: events.data ?? [] };
  }, refetchInterval: 60000 });
  const refresh = () => qc.invalidateQueries({ queryKey: ["job-alerts"] });
  function edit(rule?: Tables<"job_alerts">) { setEditId(rule?.id ?? null); setFilters(rule ? { ...emptyHunterFilters, ...rule.filters as unknown as HunterFilters, role: rule.query } : emptyHunterFilters); setThreshold(rule?.min_match ?? 75); setOpen(true); }
  async function save() {
    if (!state.account) return;
    if (!editId && subscription.plan === "free" && (query.data?.rules.filter(r => r.is_active).length ?? 0) >= 1) return promptUpgrade("JOB_ALERTS");
    setBusy(true);
    const values = { query: filters.role.trim(), filters: filters as never, min_match: threshold, frequency: "sync", updated_at: new Date().toISOString() };
    const result = editId ? await supabase.from("job_alerts").update(values).eq("id", editId) : await supabase.from("job_alerts").insert({ ...values, user_id: state.account.id });
    setBusy(false);
    if (result.error) toast.error(result.error.message);
    else { setOpen(false); void refresh(); toast.success("Alerta salvo."); }
  }
  async function toggle(rule: Tables<"job_alerts">) {
    const { error } = await supabase.from("job_alerts").update({ is_active: !rule.is_active, updated_at: new Date().toISOString() }).eq("id", rule.id);
    if (error) toast.error(error.message); else void refresh();
  }
  async function remove(id: string) {
    const { error } = await supabase.from("job_alerts").delete().eq("id", id);
    if (error) toast.error("Não foi possível excluir o alerta."); else void refresh();
  }
  return <div className="mx-auto max-w-5xl space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="flex items-center gap-2 text-3xl font-bold"><Bell className="h-7 w-7 text-primary" />Alertas inteligentes</h1><p className="mt-1 text-muted-foreground">Oportunidades acima do seu match mínimo.</p></div><Button onClick={() => edit()}><Plus className="mr-2 h-4 w-4" />Criar alerta</Button></header>
    <p className="text-sm text-muted-foreground">Notificações no Matchfy · atualização de vagas a cada 2 horas{subscription.plan === "free" ? " · Free: 1 alerta ativo" : ""}</p>
    <Tabs value={tab} onValueChange={setTab}><TabsList><TabsTrigger value="active">Meus alertas ({query.data?.rules.length ?? 0})</TabsTrigger><TabsTrigger value="history">Histórico ({query.data?.events.filter(e => !e.is_read).length ?? 0} novos)</TabsTrigger></TabsList>
      {query.isLoading ? <LoadingState /> : query.isError ? <ErrorState onRetry={() => void query.refetch()} /> : <>
        <TabsContent value="active" className="space-y-4">{!query.data?.rules.length ? <EmptyState title="Nenhum alerta criado" description="Escolha o cargo e o match mínimo para receber oportunidades." action={<Button onClick={() => edit()}>Criar primeiro alerta</Button>} /> : query.data.rules.map(r => {
          const f = r.filters as unknown as HunterFilters;
          return <article className="rounded-lg border bg-card p-5" key={r.id}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{r.query || "Todas as áreas"}</h2><p className="mt-1 text-sm text-muted-foreground">Mais de {r.min_match}% de match · {f.location || "Qualquer localização"} · {f.models?.join(", ") || "Todas as modalidades"}</p><p className="mt-1 text-xs text-muted-foreground">{r.is_active ? "Ativo" : "Pausado"}</p></div><div className="flex items-center gap-2"><Switch aria-label={`Ativar alerta ${r.query || "todas as áreas"}`} checked={r.is_active} onCheckedChange={() => void toggle(r)} /><Button size="icon" variant="ghost" title="Editar alerta" aria-label="Editar alerta" onClick={() => edit(r)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title="Excluir alerta" aria-label="Excluir alerta" onClick={() => { if (window.confirm("Excluir este alerta e suas notificações?")) void remove(r.id); }}><Trash2 className="h-4 w-4" /></Button></div></div></article>;
        })}</TabsContent>
        <TabsContent value="history" className="space-y-3">{!query.data?.events.length ? <EmptyState title="Nenhuma oportunidade acima do limite ainda" description="Seu alerta permanece ativo. Novas vagas aparecerão aqui quando atenderem aos critérios." /> : <><Button variant="outline" size="sm" onClick={async () => { const { error } = await supabase.from("job_alert_events").update({ is_read: true }).eq("user_id", state.account?.id ?? ""); if (error) toast.error("Não foi possível marcar como lidas."); else void refresh(); }}><CheckCheck className="mr-2 h-4 w-4" />Marcar todas como lidas</Button>{query.data.events.map(e => <article key={e.id} className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 ${e.is_read ? "bg-background" : "bg-accent"}`}><div className="min-w-0"><h2 className="break-words font-semibold">{e.job_title}</h2><p className="text-sm text-muted-foreground">{e.company_name} · {new Date(e.created_at).toLocaleDateString("pt-BR")}</p><p className="text-sm font-medium text-success">{e.score}% match</p></div><Button variant="outline" asChild><Link to="/jobs/$jobId" params={{ jobId: e.job_id }} onClick={() => { void supabase.from("job_alert_events").update({ is_read: true }).eq("id", e.id).then(() => void refresh()); }}>Ver oportunidade</Link></Button></article>)}</>}</TabsContent>
      </>}
    </Tabs>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{editId ? "Editar alerta" : "Criar alerta"}</DialogTitle></DialogHeader><div className="space-y-5"><Label>Me avise quando aparecer uma vaga com mais de {threshold}% de match.</Label><Slider aria-label="Porcentagem mínima de match" value={[threshold]} onValueChange={v => setThreshold(v[0] ?? 75)} min={0} max={100} step={1} /><HunterFilterFields value={filters} onChange={setFilters} id="alert" /><Button className="w-full" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{busy ? "Salvando…" : "Salvar alerta"}</Button></div></DialogContent></Dialog>
  </div>;
}