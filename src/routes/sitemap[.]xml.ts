import { createFileRoute } from "@tanstack/react-router";
import { listPublicJobs } from "@/lib/public-jobs.functions";
import { buildSitemapXml } from "@/lib/public-portal";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        const { jobs } = await listPublicJobs({ data: { limit: 500 } });
        return new Response(buildSitemapXml(origin, jobs), {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
