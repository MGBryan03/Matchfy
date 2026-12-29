import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/store";
import { useJobsData } from "@/lib/jobs";
import { rankJobs } from "@/services/matching";
import { computeCareerScore, type RoadmapResult, type RoadmapStep, type RoadmapTarget } from "@/services/career";

export interface SavedRoadmap {
  id: string;
  target: RoadmapTarget;
  steps: RoadmapStep[];
  readiness: number;
  updated_at: string;
}

export interface RecentAts {
  score: number | null;
  created_at: string;
  job: string;
}

/** Fonte única dos dados de carreira: reaproveita perfil, currículos, candidaturas, vagas e análises ATS já existentes. */
export function useCareerData() {
  const { state } = useApp();
  const { jobs, getJob } = useJobsData();
  const [ats, setAts] = useState<RecentAts[]>([]);
  const [roadmap, setRoadmap] = useState<SavedRoadmap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const uid = state.account?.id;

  const reload = useCallback(async () => {
    if (!uid) return;
    setError(false);
    const [a, r] = await Promise.all([
      supabase.from("ats_analyses").select("score, created_at, result").eq("user_id", uid).order("created_at", { ascending: false }).limit(10),
      supabase.from("career_roadmaps").select("id, target, steps, readiness, updated_at").eq("user_id", uid).order("updated_at", { ascending: false }).limit(1),
    ]);
    if (a.error || r.error) setError(true);
    setAts(
      (a.data ?? []).map((x) => {
        const res = (x.result ?? {}) as { jobTitle?: string; job?: { title?: string } };
        return { score: x.score, created_at: x.created_at, job: res.jobTitle ?? res.job?.title ?? "Vaga" };
      }),
    );
    const row = r.data?.[0];
    setRoadmap(row ? ({ ...row, target: row.target as unknown as RoadmapTarget, steps: row.steps as unknown as RoadmapStep[] } as SavedRoadmap) : null);
    setLoading(false);
  }, [uid]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const topMatches = useMemo(() => rankJobs(state.profile, jobs).slice(0, 15), [state.profile, jobs]);
  const score = useMemo(
    () =>
      computeCareerScore({
        profile: state.profile,
        resumes: state.resumes,
        applications: state.applications,
        atsScores: ats.map((a) => a.score ?? 0),
        topMatches,
      }),
    [state.profile, state.resumes, state.applications, ats, topMatches],
  );

  const saveRoadmap = useCallback(
    async (result: RoadmapResult) => {
      if (!uid) return false;
      const payload = {
        user_id: uid,
        goal: `${result.target.role} ${result.target.seniority}`.trim(),
        target: result.target as never,
        steps: result.steps as never,
        readiness: result.readiness,
        updated_at: new Date().toISOString(),
      };
      const q = roadmap ? supabase.from("career_roadmaps").update(payload).eq("id", roadmap.id).select().single() : supabase.from("career_roadmaps").insert(payload).select().single();
      const { data, error: e } = await q;
      if (e || !data) return false;
      setRoadmap({ id: data.id, target: result.target, steps: result.steps, readiness: result.readiness, updated_at: payload.updated_at });
      return true;
    },
    [uid, roadmap],
  );

  return { state, jobs, getJob, ats, roadmap, score, topMatches, loading, error, reload, saveRoadmap };
}
