import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Bot, Lock, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/lib/store";
import { useSubscription } from "@/lib/subscription";
import { createThread } from "./_app.copilot";

export const SUGGESTIONS = [
  "Por que estou recebendo poucas entrevistas?",
  "Meu currículo está competitivo?",
  "Quais skills estão faltando?",
  "O que preciso aprender para chegar ao próximo nível?",
  "Como posso melhorar meu perfil?",
  "Quais vagas combinam comigo?",
  "Me explique meu Career Score.",
];

export const Route = createFileRoute("/_app/copilot/")({
  head: () => ({ meta: [
    { title: "Nova conversa de carreira — Matchfy Copilot" },
    { name: "description", content: "Comece uma conversa sobre seu currículo, vagas e objetivos profissionais." },
    { property: "og:title", content: "Nova conversa de carreira — Matchfy Copilot" },
    { property: "og:description", content: "Orientação de carreira com o contexto do seu perfil Matchfy." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CopilotHome,
});

function CopilotHome() {
  const { state } = useApp();
  const { can, promptUpgrade } = useSubscription();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const allowed = can("COPILOT");

  const start = async (q: string) => {
    if (!q.trim() || !state.account) return;
    if (!allowed) return promptUpgrade("COPILOT");
    setBusy(true);
    const id = await createThread(state.account.id, q.slice(0, 60));
    setBusy(false);
    if (!id) return toast.error("Não foi possível iniciar a conversa.");
    void navigate({ to: "/copilot/$threadId", params: { threadId: id }, search: { q } });
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 rounded-xl border bg-card p-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <Bot className="h-7 w-7" />
      </div>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Matchfy Copilot</h1>
        <p className="text-muted-foreground">Sua IA pessoal de carreira.</p>
      </div>
      {!allowed && (
        <div className="flex max-w-md flex-col items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
          <Lock className="h-4 w-4 text-primary" />
          <p>O Copilot usa seu currículo, Career Score e roadmap para responder. Disponível nos planos Premium e Pro.</p>
          <Button size="sm" onClick={() => promptUpgrade("COPILOT")}>Desbloquear Premium</Button>
        </div>
      )}
      <div className="grid w-full max-w-2xl gap-2 sm:grid-cols-2">
        {SUGGESTIONS.slice(0, 6).map((s) => (
          <button key={s} type="button" disabled={busy} onClick={() => void start(s)} className="rounded-lg border bg-background p-3 text-left text-sm transition hover:border-primary hover:bg-primary/5">
            {s}
          </button>
        ))}
      </div>
      <form
        className="flex w-full max-w-2xl items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void start(text);
        }}
      >
        <Textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void start(text);
            }
          }}
          placeholder="Pergunte sobre sua carreira…"
          className="min-h-[52px] resize-none"
        />
        <Button type="submit" size="icon" className="h-[52px] w-[52px] shrink-0" disabled={busy || !text.trim()} aria-label="Enviar">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
