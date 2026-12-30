import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  LOCAL_REPORTS_KEY,
  REPORT_REASONS,
  isDuplicateReport,
  parseLocalReports,
  validateReport,
  type JobReport,
  type ReportReasonCode,
} from "@/lib/moderation";
import type { PublicJob } from "@/lib/public-portal";

/**
 * Denúncia antifraude: autenticado -> feedback (job_report) p/ moderação no
 * admin; visitante -> fila local explícita (não finge envio).
 */
export function ReportJobButton({ job }: { job: PublicJob }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReasonCode>("scam_payment");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  async function submit() {
    const validation = validateReport({ reason, details });
    if (!validation.ok) {
      toast.error(validation.error);
      return;
    }
    setSending(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const report: JobReport = {
        id: crypto.randomUUID(),
        jobId: job.id,
        jobTitle: job.title,
        companyName: job.companyName,
        reason,
        details: details.trim(),
        reporterId: auth.user?.id ?? null,
        status: "open",
        createdAt: new Date().toISOString(),
      };
      const local = parseLocalReports(localStorage.getItem(LOCAL_REPORTS_KEY));
      if (isDuplicateReport(report, local)) {
        toast.info("Você já denunciou esta vaga por este motivo hoje.");
        setOpen(false);
        return;
      }
      if (auth.user) {
        const { error } = await supabase.from("feedback").insert({
          user_id: auth.user.id,
          type: "job_report",
          subject: `[${reason}] ${job.title} — ${job.companyName} (vaga ${job.id})`,
          message: details.trim(),
          user_email: auth.user.email ?? null,
        });
        if (error) throw error;
        localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify([report, ...local].slice(0, 100)));
        toast.success("Denúncia enviada para moderação. Obrigado por avisar.");
      } else {
        localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify([report, ...local].slice(0, 100)));
        toast.info("Denúncia salva neste aparelho. Entre na sua conta para enviá-la à moderação.");
      }
      setOpen(false);
      setDetails("");
    } catch {
      toast.error("Não foi possível registrar a denúncia agora. Tente novamente.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          <Flag className="mr-1.5 h-4 w-4" aria-hidden /> Denunciar vaga
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Denunciar esta vaga</DialogTitle>
          <DialogDescription>
            Ajuda a proteger outros candidatos. A vaga não é removida automaticamente: nossa
            moderação analisa cada denúncia.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Motivo</Label>
            <Select value={reason} onValueChange={(v) => setReason(v as ReportReasonCode)}>
              <SelectTrigger aria-label="Motivo da denúncia">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPORT_REASONS.map((r) => (
                  <SelectItem key={r.code} value={r.code}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-details">O que aconteceu?</Label>
            <Textarea
              id="report-details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Descreva sem compartilhar senhas ou códigos."
              rows={4}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={sending}>
            {sending ? "Enviando…" : "Enviar denúncia"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
