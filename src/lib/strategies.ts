import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/store";
import type { Strategy, StrategyData } from "@/lib/stage5";
import type { Json } from "@/integrations/supabase/types";

export function useStrategies(kind: Strategy["kind"]) {
  const { state } = useApp();
  const qc = useQueryClient();
  const userId = state.account?.id;
  const queryKey = ["strategies", kind, userId];
  const query = useQuery({
    queryKey,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("career_strategies")
        .select("*")
        .eq("user_id", userId ?? "")
        .eq("kind", kind)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Strategy[];
    },
  });
  async function save(title: string, data: StrategyData, id?: string) {
    if (!userId) throw new Error("Entre na sua conta.");
    const payload = {
      title,
      data: data as unknown as NonNullable<Json>,
      updated_at: new Date().toISOString(),
    };
    const result = id
      ? await supabase
          .from("career_strategies")
          .update(payload)
          .eq("id", id)
          .eq("user_id", userId)
          .select()
          .single()
      : await supabase
          .from("career_strategies")
          .insert({ ...payload, kind, user_id: userId })
          .select()
          .single();
    if (result.error || !result.data) throw new Error("Não foi possível salvar esta preparação.");
    await qc.invalidateQueries({ queryKey });
    return result.data as unknown as Strategy;
  }
  async function remove(id: string) {
    const { error } = await supabase
      .from("career_strategies")
      .delete()
      .eq("id", id)
      .eq("user_id", userId ?? "");
    if (error) throw error;
    await qc.invalidateQueries({ queryKey });
  }
  return { ...query, save, remove };
}
