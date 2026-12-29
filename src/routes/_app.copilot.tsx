import { createFileRoute, Link, Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Bot, MessageSquarePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/store";
import { useSubscription } from "@/lib/subscription";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/copilot")({
  head: () => ({
    meta: [
      { title: "Matchfy Copilot — Sua IA pessoal de carreira" },
      { name: "description", content: "Converse com uma IA que conhece seu currículo, seu Career Score e seu roadmap." },
      { property: "og:title", content: "Matchfy Copilot" },
      { property: "og:description", content: "Sua IA pessoal de carreira." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CopilotLayout,
});

interface ThreadRow {
  id: string;
  title: string;
  updated_at: string;
}

export const THREADS_EVENT = "copilot:threads";

export async function createThread(userId: string, title = "Nova conversa"): Promise<string | null> {
  const { data, error } = await supabase.from("copilot_conversations").insert({ user_id: userId, title, messages: [] }).select("id").single();
  if (error || !data) return null;
  window.dispatchEvent(new Event(THREADS_EVENT));
  return data.id;
}

function CopilotLayout() {
  const { state } = useApp();
  const { can } = useSubscription();
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { threadId?: string };
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const uid = state.account?.id;
  const allowed = can("COPILOT");

  const load = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase.from("copilot_conversations").select("id, title, updated_at").eq("user_id", uid).order("updated_at", { ascending: false }).limit(50);
    setThreads(data ?? []);
  }, [uid]);

  useEffect(() => {
    void load();
    const h = () => void load();
    window.addEventListener(THREADS_EVENT, h);
    return () => window.removeEventListener(THREADS_EVENT, h);
  }, [load]);

  const remove = async (id: string) => {
    const { error } = await supabase.from("copilot_conversations").delete().eq("id", id);
    if (error) { toast.error("Não foi possível excluir."); return; }
    setThreads((t) => t.filter((x) => x.id !== id));
    if (params.threadId === id) void navigate({ to: "/copilot" });
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] min-h-[520px] gap-4">
      {allowed && (
        <aside className="hidden w-64 shrink-0 flex-col rounded-xl border bg-card md:flex">
          <div className="border-b p-3">
            <Button asChild className="w-full" size="sm">
              <Link to="/copilot">
                <MessageSquarePlus className="mr-2 h-4 w-4" /> Nova conversa
              </Link>
            </Button>
          </div>
          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {threads.length === 0 && <p className="p-3 text-xs text-muted-foreground">Nenhuma conversa ainda.</p>}
            {threads.map((t) => (
              <div key={t.id} className={cn("group flex items-center gap-1 rounded-md pr-1 hover:bg-muted", params.threadId === t.id && "bg-muted")}>
                <Link to="/copilot/$threadId" params={{ threadId: t.id }} className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-sm">
                  <Bot className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate">{t.title || "Conversa"}</span>
                </Link>
                <button type="button" aria-label="Excluir conversa" onClick={() => void remove(t.id)} className="rounded p-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}
