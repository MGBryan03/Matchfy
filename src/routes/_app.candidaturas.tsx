import { createFileRoute } from "@tanstack/react-router";
import { ApplicationBoard } from "@/components/application-board";
export const Route = createFileRoute("/_app/candidaturas")({
  head: () => ({
    meta: [
      { title: "Central de candidaturas — Matchfy" },
      {
        name: "description",
        content: "Acompanhe candidaturas, entrevistas, currículos e respostas em oito etapas.",
      },
      { property: "og:title", content: "Central de candidaturas — Matchfy" },
      {
        property: "og:description",
        content: "Seu quadro de oportunidades e métricas de candidatura.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ApplicationBoard,
});
