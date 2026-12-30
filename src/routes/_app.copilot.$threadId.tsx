import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, Bot, Loader2, Send, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/lib/subscription";
import { useCareerData } from "@/lib/career-data";
import { buildCopilotContext } from "@/lib/copilot-context";
import { THREADS_EVENT } from "./_app.copilot";
import { SUGGESTIONS } from "./_app.copilot.index";

export const Route = createFileRoute("/_app/copilot/$threadId")({
  head: () => ({
    meta: [
      { title: "Conversa salva — Matchfy Copilot" },
      {
        name: "description",
        content: "Continue sua conversa de carreira e acompanhe as orientações do Matchfy Copilot.",
      },
      { property: "og:title", content: "Conversa salva — Matchfy Copilot" },
      {
        property: "og:description",
        content: "Sua conversa pessoal sobre carreira, currículo e oportunidades.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: z.object({ q: z.string().optional() }),
  component: ThreadPage,
});

interface Msg {
  role: "user" | "assistant";
  content: string;
  error?: boolean;
}

function ThreadPage() {
  const { threadId } = Route.useParams();
  return <ChatWindow key={threadId} threadId={threadId} />;
}

function ChatWindow({ threadId }: { threadId: string }) {
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const career = useCareerData();
  const { can, remaining, promptUpgrade } = useSubscription();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "submitted" | "streaming">("idle");
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const autoSent = useRef(false);

  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase
        .from("copilot_conversations")
        .select("messages")
        .eq("id", threadId)
        .maybeSingle();
      if (error || !data) setNotFound(true);
      else setMessages((data.messages as unknown as Msg[]) ?? []);
      setLoaded(true);
    })();
  }, [threadId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  const persist = useCallback(
    async (msgs: Msg[]) => {
      const clean = msgs.filter((m) => !m.error);
      const { error } = await supabase
        .from("copilot_conversations")
        .update({ messages: clean as never, updated_at: new Date().toISOString() })
        .eq("id", threadId);
      if (error) toast.error("Não foi possível salvar a conversa.");
      else window.dispatchEvent(new Event(THREADS_EVENT));
    },
    [threadId],
  );

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || status !== "idle") return;
      if (!can("COPILOT")) return promptUpgrade("COPILOT");
      if (remaining("copilot_messages") <= 0) {
        toast.error("Limite mensal de mensagens do Copilot atingido.");
        return;
      }
      // Quota é reservada/consumida uma única vez no servidor (/api/copilot).
      const history: Msg[] = [...messages.filter((m) => !m.error), { role: "user", content }];
      setMessages(history);
      setInput("");
      setStatus("submitted");
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let answer = "";
      try {
        const { data: sess } = await supabase.auth.getSession();
        const context = buildCopilotContext({
          profile: career.state.profile,
          resumes: career.state.resumes,
          applications: career.state.applications,
          ats: career.ats,
          score: career.score,
          roadmap: career.roadmap,
          topMatches: career.topMatches,
          getJob: career.getJob,
        });
        const res = await fetch("/api/copilot", {
          method: "POST",
          signal: ctrl.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sess.session?.access_token ?? ""}`,
            "x-idempotency-key": `copilot:${threadId}:${crypto.randomUUID()}`,
          },
          body: JSON.stringify({
            context,
            messages: history.map(({ role, content: c }) => ({ role, content: c })),
          }),
        });
        if (!res.ok || !res.body)
          throw new Error((await res.text()) || "Não foi possível responder agora.");
        setStatus("streaming");
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          answer += dec.decode(value, { stream: true });
          setMessages([...history, { role: "assistant", content: answer }]);
        }
        if (!answer.trim())
          throw new Error("A IA não retornou resposta. Tente reformular mais tarde.");
        const final: Msg[] = [...history, { role: "assistant", content: answer }];
        setMessages(final);
        await persist(final);
      } catch (e) {
        if (ctrl.signal.aborted) {
          const final: Msg[] = [
            ...history,
            {
              role: "assistant",
              content: answer ? `${answer}\n\n_(interrompido)_` : "_(interrompido)_",
            },
          ];
          setMessages(final);
          await persist(final);
        } else {
          setMessages([
            ...history,
            {
              role: "assistant",
              content: e instanceof Error ? e.message : "Erro inesperado.",
              error: true,
            },
          ]);
          await persist(history);
        }
      } finally {
        abortRef.current = null;
        setStatus("idle");
        setTimeout(() => inputRef.current?.focus(), 0);
      }
    },
    [status, can, promptUpgrade, remaining, threadId, messages, career, persist],
  );

  useEffect(() => {
    if (loaded && !notFound && q && messages.length === 0 && !autoSent.current && !career.loading) {
      autoSent.current = true;
      void navigate({ search: {}, replace: true });
      void send(q);
    }
  }, [loaded, notFound, q, messages.length, career.loading, send, navigate]);

  if (notFound)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border bg-card">
        <p className="text-muted-foreground">Conversa não encontrada.</p>
        <Button asChild variant="outline">
          <Link to="/copilot">Voltar</Link>
        </Button>
      </div>
    );

  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-xl border bg-card">
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <Button asChild variant="ghost" size="icon" className="md:hidden">
          <Link to="/copilot" aria-label="Voltar">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Bot className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold leading-none">Matchfy Copilot</p>
          <p className="text-xs text-muted-foreground">
            Career Score {career.score.total}/1000 · contexto do seu perfil
          </p>
        </div>
      </header>
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
        {!loaded && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
        {loaded && messages.length === 0 && status === "idle" && (
          <div className="grid gap-2 sm:grid-cols-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s)}
                className="rounded-lg border p-3 text-left text-sm hover:border-primary hover:bg-primary/5"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-foreground px-4 py-2.5 text-sm text-background">
                {m.content}
              </div>
            </div>
          ) : (
            <div key={i} className="flex gap-3">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Bot className="h-4 w-4" />
              </div>
              <div
                className={
                  m.error
                    ? "rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
                    : "prose prose-sm max-w-none dark:prose-invert"
                }
              >
                {m.error ? m.content : <ReactMarkdown>{m.content}</ReactMarkdown>}
              </div>
            </div>
          ),
        )}
        {status === "submitted" && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Analisando seu contexto…
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form
        className="flex items-end gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <Textarea
          ref={inputRef}
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
          placeholder="Pergunte ao Copilot…"
          className="min-h-[48px] resize-none"
        />
        {status === "idle" ? (
          <Button
            type="submit"
            size="icon"
            className="h-12 w-12 shrink-0"
            disabled={!input.trim()}
            aria-label="Enviar"
          >
            <Send className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-12 w-12 shrink-0"
            onClick={() => abortRef.current?.abort()}
            aria-label="Parar"
          >
            <Square className="h-4 w-4" />
          </Button>
        )}
      </form>
    </div>
  );
}
