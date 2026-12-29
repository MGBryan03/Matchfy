import { createFileRoute } from "@tanstack/react-router";
import { ApplicationBoard } from "@/components/application-board";

export const Route = createFileRoute("/_app/applications")({
  head: () => ({
    meta: [
      { title: "Candidaturas — Matchfy" },
      { name: "description", content: "Acompanhe cada candidatura em um quadro por etapa." },
      { property: "og:title", content: "Candidaturas — Matchfy" },
      { property: "og:description", content: "Quadro de acompanhamento das suas candidaturas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ApplicationBoard,
});
