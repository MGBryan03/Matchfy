export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_user_id?: string | null
        }
        Relationships: []
      }
      ai_usage_logs: {
        Row: {
          created_at: string
          endpoint: string
          estimated_cost_usd: number
          id: string
          input_tokens: number
          latency_ms: number
          model: string
          output_tokens: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint: string
          estimated_cost_usd?: number
          id?: string
          input_tokens?: number
          latency_ms?: number
          model?: string
          output_tokens?: number
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          estimated_cost_usd?: number
          id?: string
          input_tokens?: number
          latency_ms?: number
          model?: string
          output_tokens?: number
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      applications: {
        Row: {
          data: NonNullable<Json>
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ats_analyses: {
        Row: {
          created_at: string
          id: string
          result: NonNullable<Json>
          resume_id: string | null
          score: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          result?: NonNullable<Json>
          resume_id?: string | null
          score?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          result?: NonNullable<Json>
          resume_id?: string | null
          score?: number | null
          user_id?: string
        }
        Relationships: []
      }
      career_roadmaps: {
        Row: {
          created_at: string
          goal: string
          id: string
          readiness: number
          steps: NonNullable<Json>
          target: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goal?: string
          id?: string
          readiness?: number
          steps?: NonNullable<Json>
          target?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          goal?: string
          id?: string
          readiness?: number
          steps?: NonNullable<Json>
          target?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      career_scores: {
        Row: {
          breakdown: NonNullable<Json>
          created_at: string
          id: string
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          breakdown?: NonNullable<Json>
          created_at?: string
          id?: string
          score?: number
          user_id: string
        }
        Update: {
          breakdown?: NonNullable<Json>
          created_at?: string
          id?: string
          score?: number
          user_id?: string
        }
        Relationships: []
      }
      career_strategies: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          kind: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      copilot_conversations: {
        Row: {
          created_at: string
          id: string
          messages: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          created_at: string
          id: string
          message: string
          subject: string
          type: string
          user_email: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          subject: string
          type: string
          user_email?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          subject?: string
          type?: string
          user_email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      interview_ai_access: {
        Row: {
          denied: boolean
          id: number
          reason: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          denied?: boolean
          id?: number
          reason?: string
          updated_at?: string
        }
        Update: {
          denied?: boolean
          id?: number
          reason?: string
          updated_at?: string
        }
        Relationships: []
      }
      interview_simulations: {
        Row: {
          context_data: NonNullable<Json>
          created_at: string
          id: string
          interview_type: string
          job_data: NonNullable<Json>
          job_title: string
          report: Json | null
          revision: number
          score: number | null
          seniority: string
          status: string
          transcript: NonNullable<Json>
          turn_limit: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context_data?: NonNullable<Json>
          created_at?: string
          id?: string
          interview_type?: string
          job_data?: NonNullable<Json>
          job_title?: string
          report?: Json | null
          revision?: number
          score?: number | null
          seniority?: string
          status?: string
          transcript?: NonNullable<Json>
          turn_limit?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          context_data?: NonNullable<Json>
          created_at?: string
          id?: string
          interview_type?: string
          job_data?: NonNullable<Json>
          job_title?: string
          report?: Json | null
          revision?: number
          score?: number | null
          seniority?: string
          status?: string
          transcript?: NonNullable<Json>
          turn_limit?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      job_alert_events: {
        Row: {
          alert_id: string
          company_name: string
          created_at: string
          id: string
          is_read: boolean
          job_id: string
          job_title: string
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          company_name?: string
          created_at?: string
          id?: string
          is_read?: boolean
          job_id: string
          job_title: string
          score: number
          user_id: string
        }
        Update: {
          alert_id?: string
          company_name?: string
          created_at?: string
          id?: string
          is_read?: boolean
          job_id?: string
          job_title?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_alert_events_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "job_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_alert_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_alerts: {
        Row: {
          created_at: string
          filters: NonNullable<Json>
          frequency: string
          id: string
          is_active: boolean
          min_match: number
          query: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filters?: NonNullable<Json>
          frequency?: string
          id?: string
          is_active?: boolean
          min_match?: number
          query?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: NonNullable<Json>
          frequency?: string
          id?: string
          is_active?: boolean
          min_match?: number
          query?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      job_analyses: {
        Row: {
          created_at: string
          id: string
          job_id: string | null
          job_title: string
          result: NonNullable<Json>
          score: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_id?: string | null
          job_title?: string
          result?: NonNullable<Json>
          score?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string | null
          job_title?: string
          result?: NonNullable<Json>
          score?: number | null
          user_id?: string
        }
        Relationships: []
      }
      job_hunter_preferences: {
        Row: {
          filters: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          filters?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          filters?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      job_search_history: {
        Row: {
          created_at: string
          filters: NonNullable<Json>
          id: string
          query: string
          results_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          query?: string
          results_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          query?: string
          results_count?: number
          user_id?: string
        }
        Relationships: []
      }
      job_sync_history: {
        Row: {
          deduplicated_count: number
          error_message: string | null
          expired_count: number
          fetched_count: number
          finished_at: string | null
          id: string
          source_report: NonNullable<Json>
          started_at: string
          status: string
          upserted_count: number
        }
        ComputedFields: never
        Insert: {
          deduplicated_count?: number
          error_message?: string | null
          expired_count?: number
          fetched_count?: number
          finished_at?: string | null
          id?: string
          source_report?: NonNullable<Json>
          started_at?: string
          status?: string
          upserted_count?: number
        }
        Update: {
          deduplicated_count?: number
          error_message?: string | null
          expired_count?: number
          fetched_count?: number
          finished_at?: string | null
          id?: string
          source_report?: NonNullable<Json>
          started_at?: string
          status?: string
          upserted_count?: number
        }
        Relationships: []
      }
      job_sync_state: {
        Row: {
          id: number
          last_result: Json | null
          last_run_at: string | null
          lease_expires_at: string | null
          lease_owner: string | null
          paused: boolean
        }
        ComputedFields: never
        Insert: {
          id?: number
          last_result?: Json | null
          last_run_at?: string | null
          lease_expires_at?: string | null
          lease_owner?: string | null
          paused?: boolean
        }
        Update: {
          id?: number
          last_result?: Json | null
          last_run_at?: string | null
          lease_expires_at?: string | null
          lease_owner?: string | null
          paused?: boolean
        }
        Relationships: []
      }
      jobs: {
        Row: {
          area: string
          availability_status: string
          canonical_fingerprint: string | null
          company_name: string
          company_website: string
          country: string
          description: string
          desirable: NonNullable<Json>
          duplicate_sources: NonNullable<Json>
          employment_type: string | null
          expires_at: string | null
          external_id: string
          geo_restrictions: string[]
          id: string
          is_active: boolean
          keywords: NonNullable<Json>
          last_verified_at: string
          location: string
          min_years: number
          published_at: string | null
          requirements: NonNullable<Json>
          responsibilities: NonNullable<Json>
          salary_currency: string
          salary_max: number | null
          salary_min: number | null
          salary_period: string
          scam_risk_level: string
          scam_signals: NonNullable<Json>
          search_vector: unknown
          seniority: string
          source: string
          source_reliability: number
          synced_at: string
          title: string
          url: string
          work_model: string
        }
        ComputedFields: never
        Insert: {
          area?: string
          availability_status?: string
          canonical_fingerprint?: string | null
          company_name?: string
          company_website?: string
          country?: string
          description?: string
          desirable?: NonNullable<Json>
          duplicate_sources?: NonNullable<Json>
          employment_type?: string | null
          expires_at?: string | null
          external_id: string
          geo_restrictions?: string[]
          id: string
          is_active?: boolean
          keywords?: NonNullable<Json>
          last_verified_at?: string
          location?: string
          min_years?: number
          published_at?: string | null
          requirements?: NonNullable<Json>
          responsibilities?: NonNullable<Json>
          salary_currency?: string
          salary_max?: number | null
          salary_min?: number | null
          salary_period?: string
          scam_risk_level?: string
          scam_signals?: NonNullable<Json>
          search_vector?: unknown
          seniority?: string
          source: string
          source_reliability?: number
          synced_at?: string
          title: string
          url?: string
          work_model?: string
        }
        Update: {
          area?: string
          availability_status?: string
          canonical_fingerprint?: string | null
          company_name?: string
          company_website?: string
          country?: string
          description?: string
          desirable?: NonNullable<Json>
          duplicate_sources?: NonNullable<Json>
          employment_type?: string | null
          expires_at?: string | null
          external_id?: string
          geo_restrictions?: string[]
          id?: string
          is_active?: boolean
          keywords?: NonNullable<Json>
          last_verified_at?: string
          location?: string
          min_years?: number
          published_at?: string | null
          requirements?: NonNullable<Json>
          responsibilities?: NonNullable<Json>
          salary_currency?: string
          salary_max?: number | null
          salary_min?: number | null
          salary_period?: string
          scam_risk_level?: string
          scam_signals?: NonNullable<Json>
          search_vector?: unknown
          seniority?: string
          source?: string
          source_reliability?: number
          synced_at?: string
          title?: string
          url?: string
          work_model?: string
        }
        Relationships: []
      }
      payment_events: {
        Row: {
          event_type: string
          id: string
          payload_summary: NonNullable<Json>
          processed_at: string
          provider: string
          provider_event_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          event_type: string
          id?: string
          payload_summary?: NonNullable<Json>
          processed_at?: string
          provider?: string
          provider_event_id: string
          status?: string
        }
        Update: {
          event_type?: string
          id?: string
          payload_summary?: NonNullable<Json>
          processed_at?: string
          provider?: string
          provider_event_id?: string
          status?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_cents: number
          billing_cycle: string
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          payment_method: string | null
          plan: string
          provider: string
          provider_invoice_id: string | null
          provider_payment_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          billing_cycle?: string
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          plan?: string
          provider?: string
          provider_invoice_id?: string | null
          provider_payment_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          billing_cycle?: string
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          plan?: string
          provider?: string
          provider_invoice_id?: string | null
          provider_payment_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          code: string
          created_at: string
          features: NonNullable<Json>
          limits: NonNullable<Json>
          name: string
          price_monthly_cents: number
          price_yearly_cents: number
          tier: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          features?: NonNullable<Json>
          limits?: NonNullable<Json>
          name: string
          price_monthly_cents?: number
          price_yearly_cents?: number
          tier: number
        }
        Update: {
          code?: string
          created_at?: string
          features?: NonNullable<Json>
          limits?: NonNullable<Json>
          name?: string
          price_monthly_cents?: number
          price_yearly_cents?: number
          tier?: number
        }
        Relationships: []
      }
      privacy_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          notes: string
          request_type: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          notes?: string
          request_type: string
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          notes?: string
          request_type?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          data: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      resume_versions: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          label: string
          resume_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          label?: string
          resume_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          label?: string
          resume_id?: string
          user_id?: string
        }
        Relationships: []
      }
      resumes: {
        Row: {
          data: NonNullable<Json>
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_jobs: {
        Row: {
          created_at: string
          job_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          job_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          job_id?: string
          user_id?: string
        }
        Relationships: []
      }
      security_events: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          endpoint: string
          event_type: string
          id: string
          severity: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          endpoint?: string
          event_type: string
          id?: string
          severity?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          endpoint?: string
          event_type?: string
          id?: string
          severity?: string
          user_id?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          billing_cycle: string
          created_at: string
          current_period_end: string
          current_period_start: string
          plan: string
          provider: string | null
          provider_subscription_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: string
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          plan?: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_cycle?: string
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          plan?: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_fkey"
            columns: ["plan"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
        ]
      }
      usage_history: {
        Row: {
          amount: number
          created_at: string
          feature: string
          id: string
          idempotency_key: string | null
          metadata: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          feature: string
          id?: string
          idempotency_key?: string | null
          metadata?: NonNullable<Json>
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          feature?: string
          id?: string
          idempotency_key?: string | null
          metadata?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      usage_limits: {
        Row: {
          feature: string
          period_start: string
          updated_at: string
          used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          feature: string
          period_start?: string
          updated_at?: string
          used?: number
          user_id: string
        }
        Update: {
          feature?: string
          period_start?: string
          updated_at?: string
          used?: number
          user_id?: string
        }
        Relationships: []
      }
      user_consents: {
        Row: {
          ai_processing_consent: boolean
          marketing_emails: boolean
          policy_version: string
          privacy_accepted_at: string | null
          product_updates: boolean
          terms_accepted_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_processing_consent?: boolean
          marketing_emails?: boolean
          policy_version?: string
          privacy_accepted_at?: string | null
          product_updates?: boolean
          terms_accepted_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_processing_consent?: boolean
          marketing_emails?: boolean
          policy_version?: string
          privacy_accepted_at?: string | null
          product_updates?: boolean
          terms_accepted_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      acquire_job_sync_lease: {
        Args: { _lease_minutes?: number; _owner: string }
        Returns: string
      }
      consume_feature_quota: {
        Args: {
          _amount?: number
          _feature: string
          _idempotency_key?: string
          _metadata?: Json
        }
        Returns: Json
      }
      effective_user_plan: { Args: { _user_id: string }; Returns: string }
      ensure_free_subscription: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      stage4_alert_candidate: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["job_alerts"]["Row"],
            Database["public"]["Tables"]["job_alerts"]["ComputedFields"]
          >
          j: Omit<
            Database["public"]["Tables"]["jobs"]["Row"],
            Database["public"]["Tables"]["jobs"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      stage4_match: {
        Args: {
          j: Omit<
            Database["public"]["Tables"]["jobs"]["Row"],
            Database["public"]["Tables"]["jobs"]["ComputedFields"]
          >
          p: Json
        }
        Returns: number
      }
      stage4_normalize: { Args: { value: string }; Returns: string }
      stage4_plan: { Args: { uid: string }; Returns: string }
      stage4_term: {
        Args: { hay: string; req: string; years: number }
        Returns: boolean
      }
      stage5_finalize_application: {
        Args: {
          application_payload: Json
          ats_payload: Json
          resume_payload: Json
          strategy_id: string
        }
        Returns: Json
      }
      stage5_is_pro: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
