import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { LifeBuoy, Lightbulb, Mail, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/_app/support")({
  head: () => ({
    meta: [
      { title: "Suporte — Matchfy" },
      {
        name: "description",
        content: "Fale com a equipe do Matchfy ou envie sugestões para melhorar a plataforma.",
      },
      { property: "og:title", content: "Suporte — Matchfy" },
      { property: "og:description", content: "Entre em contato ou envie sugestões de melhoria." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SupportPage,
});

const contactSchema = z.object({
  subject: z.string().trim().min(3, "Informe um assunto.").max(120),
  message: z.string().trim().min(10, "Descreva sua dúvida com um pouco mais de detalhe.").max(2000),
});

const suggestionSchema = z.object({
  area: z.string().min(1, "Escolha uma área da plataforma."),
  message: z.string().trim().min(10, "Conte sua ideia com um pouco mais de detalhe.").max(2000),
});

const AREAS = [
  "Interface / aparência",
  "Busca de vagas",
  "Currículo ATS",
  "Candidaturas (Kanban)",
  "Perfil e cadastro",
  "Outra",
] as const;

function SupportPage() {
  const { state } = useApp();
  const account = state.account;

  const [contact, setContact] = useState({ subject: "", message: "" });
  const [suggestion, setSuggestion] = useState({ area: "", message: "" });
  const [sending, setSending] = useState<"contact" | "suggestion" | null>(null);

  async function sendFeedback(type: "contato" | "sugestao", subject: string, message: string) {
    if (!state.account?.id) {
      toast.error("Você precisa estar logado para enviar.");
      return false;
    }
    const { error } = await supabase.from("feedback").insert({
      user_id: state.account.id,
      type,
      subject,
      message,
      user_email: account?.email ?? null,
    });
    if (error) {
      toast.error("Não foi possível enviar. Tente novamente.");
      return false;
    }
    return true;
  }

  async function handleContact(event: React.FormEvent) {
    event.preventDefault();
    const parsed = contactSchema.safeParse(contact);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos.");
      return;
    }
    setSending("contact");
    const ok = await sendFeedback("contato", parsed.data.subject, parsed.data.message);
    setSending(null);
    if (ok) {
      toast.success("Mensagem enviada! Retornaremos em breve.");
      setContact({ subject: "", message: "" });
    }
  }

  async function handleSuggestion(event: React.FormEvent) {
    event.preventDefault();
    const parsed = suggestionSchema.safeParse(suggestion);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos.");
      return;
    }
    setSending("suggestion");
    const ok = await sendFeedback(
      "sugestao",
      `Sugestão — ${parsed.data.area}`,
      parsed.data.message,
    );
    setSending(null);
    if (ok) {
      toast.success("Sugestão enviada! Obrigado por ajudar a melhorar o Matchfy.");
      setSuggestion({ area: "", message: "" });
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <LifeBuoy className="h-6 w-6 text-primary" aria-hidden />
          Suporte
        </h1>
        <p className="text-sm text-muted-foreground">
          Precisa de ajuda ou tem uma ideia para melhorar o Matchfy? Envie por aqui — as mensagens
          chegam direto para o responsável pela plataforma.
        </p>
      </div>

      <Tabs defaultValue="contact">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="contact">
            <Mail className="mr-2 h-4 w-4" aria-hidden />
            Fale comigo
          </TabsTrigger>
          <TabsTrigger value="suggestion">
            <Lightbulb className="mr-2 h-4 w-4" aria-hidden />
            Sugestão de melhoria
          </TabsTrigger>
        </TabsList>

        <TabsContent value="contact">
          <Card>
            <CardHeader>
              <CardTitle>Entrar em contato</CardTitle>
              <CardDescription>
                Dúvidas, problemas com sua conta ou qualquer dificuldade na plataforma.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleContact} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="contact-subject">Assunto</Label>
                  <Input
                    id="contact-subject"
                    value={contact.subject}
                    onChange={(e) => setContact((p) => ({ ...p, subject: e.target.value }))}
                    placeholder="Ex.: Não consigo fazer login"
                    maxLength={120}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-message">Mensagem</Label>
                  <Textarea
                    id="contact-message"
                    value={contact.message}
                    onChange={(e) => setContact((p) => ({ ...p, message: e.target.value }))}
                    placeholder="Descreva o que está acontecendo..."
                    rows={5}
                    maxLength={2000}
                  />
                </div>
                <Button type="submit" disabled={sending !== null} className="w-full">
                  <Send className="mr-2 h-4 w-4" aria-hidden />
                  {sending === "contact" ? "Enviando..." : "Enviar mensagem"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="suggestion">
          <Card>
            <CardHeader>
              <CardTitle>Sugestão de melhoria</CardTitle>
              <CardDescription>
                Ideias para deixar a interface e a experiência de uso ainda melhores.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSuggestion} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="suggestion-area">Área da plataforma</Label>
                  <Select
                    value={suggestion.area}
                    onValueChange={(v) => setSuggestion((p) => ({ ...p, area: v }))}
                  >
                    <SelectTrigger id="suggestion-area">
                      <SelectValue placeholder="Escolha uma área" />
                    </SelectTrigger>
                    <SelectContent>
                      {AREAS.map((area) => (
                        <SelectItem key={area} value={area}>
                          {area}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="suggestion-message">Sua ideia</Label>
                  <Textarea
                    id="suggestion-message"
                    value={suggestion.message}
                    onChange={(e) => setSuggestion((p) => ({ ...p, message: e.target.value }))}
                    placeholder="Ex.: Seria ótimo se a busca de vagas tivesse filtro por..."
                    rows={5}
                    maxLength={2000}
                  />
                </div>
                <Button type="submit" disabled={sending !== null} className="w-full">
                  <Lightbulb className="mr-2 h-4 w-4" aria-hidden />
                  {sending === "suggestion" ? "Enviando..." : "Enviar sugestão"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
