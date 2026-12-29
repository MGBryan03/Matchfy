import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { buildBaseResume } from "@/services/ats";
import { contentFromText } from "@/services/ats-advanced";
import { parseJobPosting } from "@/services/job-parser";
import { rankJobs } from "@/services/matching";
import type { Job, ResumeContent } from "@/lib/types";

export interface ResumeSource {
  content: ResumeContent;
  label: string;
  resumeId?: string | undefined;
}

export const PROFILE_SOURCE = "__profile__";

export function useResumeSource(resumeId: string) {
  const { state } = useApp();
  return useMemo<ResumeSource | null>(() => {
    if (resumeId === PROFILE_SOURCE) {
      return { content: buildBaseResume(state.profile), label: "Currículo base (meu perfil)" };
    }
    const r = state.resumes.find((x) => x.id === resumeId);
    return r ? { content: r.content, label: r.name, resumeId: r.id } : null;
  }, [resumeId, state.profile, state.resumes]);
}

export function ResumeSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const { state } = useApp();
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="Currículo">
        <SelectValue placeholder="Escolha um currículo" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={PROFILE_SOURCE}>Currículo base (meu perfil)</SelectItem>
        {state.resumes.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {r.isPrimary ? "★ " : ""}
            {r.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Escolha de currículo existente ou texto colado. */
export function ResumeSourcePicker({ onPick }: { onPick: (s: ResumeSource) => void }) {
  const [id, setId] = useState(PROFILE_SOURCE);
  const [text, setText] = useState("");
  const source = useResumeSource(id);
  return (
    <Tabs defaultValue="existing">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="existing">Meus currículos</TabsTrigger>
        <TabsTrigger value="paste">Colar texto</TabsTrigger>
      </TabsList>
      <TabsContent value="existing" className="space-y-3">
        <ResumeSelect value={id} onChange={setId} />
        <Button className="w-full" variant="secondary" onClick={() => source && onPick(source)}>
          Usar este currículo
        </Button>
      </TabsContent>
      <TabsContent value="paste" className="space-y-3">
        <Textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Cole aqui o texto completo do seu currículo..."
        />
        <Button
          className="w-full"
          variant="secondary"
          onClick={() => {
            if (text.trim().length < 80) { toast.error("Cole um currículo um pouco mais completo."); return; }
            onPick({ content: contentFromText(text), label: "Currículo colado" });
          }}
        >
          Usar texto colado
        </Button>
      </TabsContent>
    </Tabs>
  );
}

/** Escolha de vaga da plataforma ou texto colado. */
export function JobPicker({ onPick, initialJobId }: { onPick: (job: Job) => void; initialJobId?: string | undefined }) {
  const { state } = useApp();
  const { jobs, getCompany } = useJobsData();
  const [jobId, setJobId] = useState(initialJobId ?? "");
  const [text, setText] = useState("");
  const options = useMemo(() => {
    const ranked = rankJobs(state.profile, jobs).slice(0, 40).map((m) => m.jobId);
    const ids = Array.from(new Set([...state.savedJobs, ...ranked]));
    return ids.map((id) => jobs.find((j) => j.id === id)).filter((j): j is Job => !!j);
  }, [jobs, state.profile, state.savedJobs]);

  return (
    <Tabs defaultValue="list">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="list">Vagas do Matchfy</TabsTrigger>
        <TabsTrigger value="paste">Colar vaga</TabsTrigger>
      </TabsList>
      <TabsContent value="list" className="space-y-3">
        <Select value={jobId} onValueChange={setJobId}>
          <SelectTrigger aria-label="Vaga">
            <SelectValue placeholder="Escolha uma vaga (salvas e mais compatíveis)" />
          </SelectTrigger>
          <SelectContent>
            {options.map((j) => (
              <SelectItem key={j.id} value={j.id}>
                {j.title} — {getCompany(j.companyId).name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          className="w-full"
          variant="secondary"
          disabled={!jobId}
          onClick={() => {
            const job = jobs.find((j) => j.id === jobId);
            if (job) onPick(job);
          }}
        >
          Usar esta vaga
        </Button>
      </TabsContent>
      <TabsContent value="paste" className="space-y-3">
        <Label htmlFor="job-text" className="sr-only">
          Texto da vaga
        </Label>
        <Textarea
          id="job-text"
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Cole aqui a descrição completa da vaga..."
        />
        <Button
          className="w-full"
          variant="secondary"
          onClick={() => {
            if (text.trim().length < 80) { toast.error("Cole uma descrição de vaga mais completa."); return; }
            onPick(parseJobPosting({ text }).job);
          }}
        >
          Usar vaga colada
        </Button>
      </TabsContent>
    </Tabs>
  );
}

/** Conteúdo premium com prévia desfocada. */
export function PremiumLock({
  locked,
  children,
  onUnlock,
  label = "Disponível no Premium",
}: {
  locked: boolean;
  children: React.ReactNode;
  onUnlock: () => void;
  label?: string;
}) {
  if (!locked) return <>{children}</>;
  return (
    <div className="relative overflow-hidden rounded-lg">
      <div className="pointer-events-none select-none blur-[5px]" aria-hidden>
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/40 p-4 text-center">
        <Lock className="h-5 w-5 text-primary" aria-hidden />
        <p className="text-sm font-medium">{label}</p>
        <Button size="sm" onClick={onUnlock}>
          Desbloquear Premium
        </Button>
      </div>
    </div>
  );
}
