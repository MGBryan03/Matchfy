import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, FileText, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/states";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/_app/resumes")({
  head: () => ({
    meta: [
      { title: "Currículos ATS — Matchfy" },
      { name: "description", content: "Biblioteca de versões do seu currículo por vaga." },
      { property: "og:title", content: "Currículos ATS — Matchfy" },
      { property: "og:description", content: "Todas as versões do seu currículo em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResumesPage,
});

function ResumesPage() {
  const { state, deleteResume, duplicateResume } = useApp();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Currículos ATS</h1>
          <p className="mt-1 text-muted-foreground">
            Uma versão por vaga, com score ATS calculado.
          </p>
        </div>
        <Button asChild>
          <Link to="/resume/create" search={{ jobId: "" }}>
            Novo currículo
          </Link>
        </Button>
      </header>

      {state.resumes.length === 0 ? (
        <EmptyState
          title="Nenhum currículo salvo"
          description="Gere uma versão adaptada a partir de uma vaga."
          action={
            <Button asChild>
              <Link to="/jobs">Escolher vaga</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4">
          {state.resumes.map((resume) => (
            <Card key={resume.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-5">
                <div className="flex items-start gap-3">
                  <span className="rounded-lg bg-primary/10 p-2 text-primary">
                    <FileText className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-medium">{resume.name}</p>
                    <p className="text-sm text-muted-foreground">
                      Atualizado em {new Date(resume.updatedAt).toLocaleDateString("pt-BR")}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge variant="secondary">Score ATS {resume.atsScore}</Badge>
                      <Badge variant="outline">{resume.status}</Badge>
                      {resume.jobTitle && <Badge variant="outline">{resume.jobTitle}</Badge>}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link to="/resume/$resumeId/edit" params={{ resumeId: resume.id }}>
                      <Pencil className="mr-2 h-4 w-4" aria-hidden />
                      Editar
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      duplicateResume(resume.id);
                      toast.success("Currículo duplicado.");
                    }}
                  >
                    <Copy className="mr-2 h-4 w-4" aria-hidden />
                    Duplicar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      deleteResume(resume.id);
                      toast.success("Currículo excluído.");
                    }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                    Excluir
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
