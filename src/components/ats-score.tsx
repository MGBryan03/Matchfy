import { useMemo } from "react";
import { CheckCircle2, Lightbulb, ScanSearch, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { buildEvidenceReport } from "@/lib/evidence";
import { analyzeReadability } from "@/lib/readability";
import type { ResumeContent } from "@/lib/types";
import type { AtsAnalysis } from "@/services/ats";

/**
 * Score ATS explicável: cada dimensão mostra peso, explicação e evidências.
 * Com `content`, inclui legibilidade de extração e status das evidências.
 */
export function ATSScore({
  analysis,
  content,
}: {
  analysis: AtsAnalysis;
  content?: ResumeContent;
}) {
  const readability = useMemo(() => (content ? analyzeReadability(content) : null), [content]);
  const evidence = useMemo(() => (content ? buildEvidenceReport(content) : null), [content]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Score ATS explicável</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-end gap-3">
          <span className="text-4xl font-bold tabular-nums text-primary">{analysis.total}</span>
          <span className="pb-1 text-sm text-muted-foreground">/100</span>
          <span className="ml-auto pb-1 text-right text-sm font-medium">{analysis.label}</span>
        </div>
        {analysis.withoutJob && (
          <p className="text-xs text-muted-foreground">
            Sem vaga de referência: a dimensão de palavras-chave mede competências evidenciadas no
            próprio currículo. Adapte para uma vaga para medir os termos dela.
          </p>
        )}

        <div className="space-y-4">
          {analysis.categories.map((category) => (
            <div key={category.key}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span>
                  {category.label}{" "}
                  <span className="text-xs text-muted-foreground">
                    (peso {Math.round(category.weight * 100)}%)
                  </span>
                </span>
                <span className="tabular-nums text-muted-foreground">{category.score}%</span>
              </div>
              <Progress
                value={category.score}
                aria-label={`${category.label}: ${category.score}%`}
              />
              <p className="mt-1 text-xs text-muted-foreground">{category.explanation}</p>
              {category.evidence.length > 0 && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs font-medium">Ver evidências</summary>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
                    {category.evidence.slice(0, 12).map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          ))}
        </div>

        {(analysis.keywords.found.length > 0 ||
          analysis.keywords.partial.length > 0 ||
          analysis.keywords.missing.length > 0) && (
          <div className="space-y-2 text-xs">
            {analysis.keywords.found.length > 0 && (
              <p>
                <span className="font-medium">Presentes: </span>
                {analysis.keywords.found.map((k) => (
                  <Badge key={k} variant="secondary" className="mr-1">
                    {k}
                  </Badge>
                ))}
              </p>
            )}
            {analysis.keywords.partial.length > 0 && (
              <p>
                <span className="font-medium">Parciais: </span>
                {analysis.keywords.partial.map((k) => (
                  <Badge key={k} variant="outline" className="mr-1">
                    {k}
                  </Badge>
                ))}
              </p>
            )}
            {analysis.keywords.missing.length > 0 && (
              <p>
                <span className="font-medium">Ausentes (só inclua se for verdade): </span>
                {analysis.keywords.missing.map((k) => (
                  <Badge key={k} variant="outline" className="mr-1 opacity-70">
                    {k}
                  </Badge>
                ))}
              </p>
            )}
          </div>
        )}

        {readability && (
          <div className="space-y-2 rounded-lg border p-3">
            <p className="flex items-center gap-2 text-sm font-medium">
              <ScanSearch className="h-4 w-4" aria-hidden />
              Legibilidade de extração: {readability.score}/100
            </p>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {readability.dimensions.map((d) => (
                <li key={d.key} className="flex justify-between gap-2">
                  <span title={d.explanation}>{d.label}</span>
                  <span className="tabular-nums">{d.score}%</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              Contatos detectados:{" "}
              {[
                readability.contacts.email && "e-mail",
                readability.contacts.phone && "telefone",
                readability.contacts.linkedin && "LinkedIn",
                readability.contacts.github && "GitHub",
              ]
                .filter(Boolean)
                .join(", ") || "nenhum"}
              .
            </p>
            {readability.issues.slice(0, 3).map((issue) => (
              <p key={issue.id} className="text-xs">
                <span className="font-medium">{issue.message}</span>{" "}
                <span className="text-muted-foreground">{issue.fix}</span>
              </p>
            ))}
          </div>
        )}

        {evidence && (
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            {evidence.readyToPublish ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            )}
            <span>Evidências: {evidence.summary} Nenhuma métrica é inventada pelo Matchfy.</span>
          </p>
        )}

        {analysis.recommendations.length > 0 && (
          <Alert>
            <Lightbulb className="h-4 w-4" aria-hidden />
            <AlertTitle>Você pode melhorar este currículo</AlertTitle>
            <AlertDescription>
              <ol className="mt-1 list-decimal space-y-1 pl-4">
                {analysis.recommendations.map((rec) => (
                  <li key={rec}>{rec}</li>
                ))}
              </ol>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
