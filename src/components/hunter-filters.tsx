import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { seniorities, workModels, type HunterFilters } from "@/lib/stage4";

export function HunterFilterFields({ value, onChange, id = "hunter" }: { value: HunterFilters; onChange: (value: HunterFilters) => void; id?: string }) {
  const field = (key: keyof HunterFilters, next: unknown) => onChange({ ...value, [key]: next });
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    <div className="space-y-2"><Label htmlFor={`${id}-role`}>Cargo</Label><Input id={`${id}-role`} placeholder="Ex.: Analista financeiro" value={value.role} onChange={e => field("role", e.target.value)} maxLength={180} /></div>
    <div className="space-y-2"><Label>Senioridade</Label><Select value={value.seniority || "all"} onValueChange={v => field("seniority", v === "all" ? "" : v)}><SelectTrigger aria-label="Senioridade"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas</SelectItem>{seniorities.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
    <div className="space-y-2"><Label htmlFor={`${id}-location`}>Localização</Label><Input id={`${id}-location`} value={value.location} placeholder="Cidade, estado ou país" onChange={e => field("location", e.target.value)} maxLength={120} /></div>
    <fieldset className="space-y-3"><legend className="text-sm font-medium">Modalidade</legend><div className="flex flex-wrap gap-4">{workModels.map(m => <Label key={m} className="flex items-center gap-2"><Checkbox checked={value.models.includes(m)} onCheckedChange={checked => field("models", checked ? [...value.models, m] : value.models.filter(x => x !== m))} />{m}</Label>)}</div></fieldset>
    <div className="space-y-2"><Label htmlFor={`${id}-salary`}>Salário mínimo mensal (R$)</Label><Input id={`${id}-salary`} type="number" min={0} value={value.salary} placeholder="Sem mínimo" onChange={e => field("salary", e.target.value)} /></div>
    <div className="space-y-2"><Label htmlFor={`${id}-skills`}>Competências / tecnologias</Label><Input id={`${id}-skills`} value={value.skills} placeholder="Excel, atendimento, Python" onChange={e => field("skills", e.target.value)} maxLength={500} /></div>
    <div className="space-y-2"><Label htmlFor={`${id}-company`}>Tipo de empresa</Label><Input id={`${id}-company`} value={value.companyType} placeholder="Ex.: hospital, startup, banco" onChange={e => field("companyType", e.target.value)} maxLength={120} /></div>
  </div>;
}