import { Lightbulb } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { AtsAnalysis } from "@/services/ats";

export function ATSScore({ analysis }: { analysis: AtsAnalysis }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Score ATS</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-end gap-3">
          <span className="text-4xl font-bold tabular-nums text-primary">{analysis.total}</span>
          <span className="pb-1 text-sm text-muted-foreground">/100</span>
          <span className="ml-auto pb-1 text-sm font-medium">{analysis.label}</span>
        </div>

        <div className="space-y-3">
          {analysis.categories.map((category) => (
            <div key={category.label}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span>{category.label}</span>
                <span className="tabular-nums text-muted-foreground">{category.score}%</span>
              </div>
              <Progress value={category.score} aria-label={`${category.label}: ${category.score}%`} />
            </div>
          ))}
        </div>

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
