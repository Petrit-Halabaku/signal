export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      ai_executions: {
        Row: {
          assessment_id: string | null;
          attempt: number;
          conversation_id: string | null;
          detached_at: string | null;
          engine: string;
          error_code: string | null;
          expected_revision: number | null;
          finished_at: string | null;
          id: string;
          input_hash: string | null;
          latency_ms: number | null;
          lease_expires_at: string;
          model_id: string;
          operation: string;
          operation_key: string;
          owner_id: string;
          parent_id: string | null;
          policy_version: string;
          prompt_version: string;
          request_id: string;
          reserved_microusd: number;
          result_id: string | null;
          run_id: string | null;
          source_version: number | null;
          started_at: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          assessment_id?: string | null;
          attempt?: number;
          conversation_id?: string | null;
          detached_at?: string | null;
          engine: string;
          error_code?: string | null;
          expected_revision?: number | null;
          finished_at?: string | null;
          id?: string;
          input_hash?: string | null;
          latency_ms?: number | null;
          lease_expires_at: string;
          model_id: string;
          operation?: string;
          operation_key: string;
          owner_id: string;
          parent_id?: string | null;
          policy_version?: string;
          prompt_version: string;
          request_id: string;
          reserved_microusd?: number;
          result_id?: string | null;
          run_id?: string | null;
          source_version?: number | null;
          started_at: string;
          status?: string;
        };
        Update: {
          assessment_id?: string | null;
          attempt?: number;
          conversation_id?: string | null;
          detached_at?: string | null;
          engine?: string;
          error_code?: string | null;
          expected_revision?: number | null;
          finished_at?: string | null;
          id?: string;
          input_hash?: string | null;
          latency_ms?: number | null;
          lease_expires_at?: string;
          model_id?: string;
          operation?: string;
          operation_key?: string;
          owner_id?: string;
          parent_id?: string | null;
          policy_version?: string;
          prompt_version?: string;
          request_id?: string;
          reserved_microusd?: number;
          result_id?: string | null;
          run_id?: string | null;
          source_version?: number | null;
          started_at?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_executions_assessment_fkey";
            columns: [
              "owner_id",
              "assessment_id",
              "conversation_id",
              "source_version",
            ];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: [
              "owner_id",
              "id",
              "conversation_id",
              "source_version",
            ];
          },
          {
            foreignKeyName: "ai_executions_membership_fkey";
            columns: ["owner_id", "run_id", "conversation_id"];
            isOneToOne: false;
            referencedRelation: "run_results";
            referencedColumns: ["owner_id", "run_id", "conversation_id"];
          },
          {
            foreignKeyName: "ai_executions_parent_fkey";
            columns: ["owner_id", "parent_id"];
            isOneToOne: false;
            referencedRelation: "response_drafts";
            referencedColumns: ["owner_id", "id"];
          },
        ];
      };
      assessments: {
        Row: {
          conversation_id: string;
          created_at: string;
          eligibility: string;
          engine: string;
          evidence: NonNullable<Json>;
          id: string;
          intent: string;
          owner_id: string;
          policy_version: string;
          reason_codes: string[];
          relevance: string;
          source_version: number;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          created_at?: string;
          eligibility: string;
          engine: string;
          evidence?: NonNullable<Json>;
          id?: string;
          intent: string;
          owner_id: string;
          policy_version: string;
          reason_codes: string[];
          relevance: string;
          source_version: number;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          eligibility?: string;
          engine?: string;
          evidence?: NonNullable<Json>;
          id?: string;
          intent?: string;
          owner_id?: string;
          policy_version?: string;
          reason_codes?: string[];
          relevance?: string;
          source_version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "assessments_conversation_fkey";
            columns: ["owner_id", "conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["owner_id", "id"];
          },
        ];
      };
      audit_events: {
        Row: {
          action: string;
          created_at: string;
          draft_id: string | null;
          entity_id: string;
          entity_kind: string;
          expires_at: string;
          from_state: string | null;
          id: string;
          input_hash: string | null;
          operation_key: string | null;
          owner_id: string;
          parent_draft_id: string | null;
          reason_code: string | null;
          request_id: string;
          to_state: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          draft_id?: string | null;
          entity_id: string;
          entity_kind: string;
          expires_at?: string;
          from_state?: string | null;
          id?: string;
          input_hash?: string | null;
          operation_key?: string | null;
          owner_id: string;
          parent_draft_id?: string | null;
          reason_code?: string | null;
          request_id: string;
          to_state: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          draft_id?: string | null;
          entity_id?: string;
          entity_kind?: string;
          expires_at?: string;
          from_state?: string | null;
          id?: string;
          input_hash?: string | null;
          operation_key?: string | null;
          owner_id?: string;
          parent_draft_id?: string | null;
          reason_code?: string | null;
          request_id?: string;
          to_state?: string;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          availability: string;
          body: string | null;
          content_hash: string;
          expires_at: string;
          external_id: string;
          first_seen_at: string;
          id: string;
          language: string | null;
          last_seen_at: string;
          owner_id: string;
          posted_at: string | null;
          provider_key: string;
          source_url: string | null;
          source_version: number;
          tags: string[];
        };
        ComputedFields: never;
        Insert: {
          availability?: string;
          body?: string | null;
          content_hash: string;
          expires_at: string;
          external_id: string;
          first_seen_at?: string;
          id?: string;
          language?: string | null;
          last_seen_at?: string;
          owner_id: string;
          posted_at?: string | null;
          provider_key: string;
          source_url?: string | null;
          source_version?: number;
          tags?: string[];
        };
        Update: {
          availability?: string;
          body?: string | null;
          content_hash?: string;
          expires_at?: string;
          external_id?: string;
          first_seen_at?: string;
          id?: string;
          language?: string | null;
          last_seen_at?: string;
          owner_id?: string;
          posted_at?: string | null;
          provider_key?: string;
          source_url?: string | null;
          source_version?: number;
          tags?: string[];
        };
        Relationships: [];
      };
      discovery_runs: {
        Row: {
          duplicate_count: number;
          error_code: string | null;
          expired_source_count: number | null;
          expires_at: string;
          finished_at: string | null;
          id: string;
          input_hash: string;
          invalid_count: number;
          lease_expires_at: string;
          operation_key: string;
          owner_id: string;
          provider_key: string;
          query_text: string;
          result_count: number;
          retry_of: string | null;
          started_at: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          duplicate_count?: number;
          error_code?: string | null;
          expired_source_count?: number | null;
          expires_at?: string;
          finished_at?: string | null;
          id?: string;
          input_hash: string;
          invalid_count?: number;
          lease_expires_at: string;
          operation_key: string;
          owner_id: string;
          provider_key: string;
          query_text: string;
          result_count?: number;
          retry_of?: string | null;
          started_at?: string;
          status?: string;
        };
        Update: {
          duplicate_count?: number;
          error_code?: string | null;
          expired_source_count?: number | null;
          expires_at?: string;
          finished_at?: string | null;
          id?: string;
          input_hash?: string;
          invalid_count?: number;
          lease_expires_at?: string;
          operation_key?: string;
          owner_id?: string;
          provider_key?: string;
          query_text?: string;
          result_count?: number;
          retry_of?: string | null;
          started_at?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "discovery_runs_owner_id_retry_of_fkey";
            columns: ["owner_id", "retry_of"];
            isOneToOne: false;
            referencedRelation: "discovery_runs";
            referencedColumns: ["owner_id", "id"];
          },
        ];
      };
      response_drafts: {
        Row: {
          ai_execution_id: string | null;
          assessment_id: string;
          body: string | null;
          conversation_id: string;
          created_at: string;
          engine: string | null;
          evidence_refs: number[] | null;
          id: string;
          origin: string;
          owner_id: string;
          parent_id: string | null;
          revision: number;
          source_version: number;
          state: string;
          state_changed_at: string;
          validation_version: string;
        };
        ComputedFields: never;
        Insert: {
          ai_execution_id?: string | null;
          assessment_id: string;
          body?: string | null;
          conversation_id: string;
          created_at?: string;
          engine?: string | null;
          evidence_refs?: number[] | null;
          id?: string;
          origin?: string;
          owner_id: string;
          parent_id?: string | null;
          revision: number;
          source_version: number;
          state?: string;
          state_changed_at?: string;
          validation_version?: string;
        };
        Update: {
          ai_execution_id?: string | null;
          assessment_id?: string;
          body?: string | null;
          conversation_id?: string;
          created_at?: string;
          engine?: string | null;
          evidence_refs?: number[] | null;
          id?: string;
          origin?: string;
          owner_id?: string;
          parent_id?: string | null;
          revision?: number;
          source_version?: number;
          state?: string;
          state_changed_at?: string;
          validation_version?: string;
        };
        Relationships: [
          {
            foreignKeyName: "response_drafts_assessment_fkey";
            columns: [
              "owner_id",
              "assessment_id",
              "conversation_id",
              "source_version",
            ];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: [
              "owner_id",
              "id",
              "conversation_id",
              "source_version",
            ];
          },
          {
            foreignKeyName: "response_drafts_execution_fkey";
            columns: ["owner_id", "ai_execution_id"];
            isOneToOne: true;
            referencedRelation: "ai_executions";
            referencedColumns: ["owner_id", "id"];
          },
          {
            foreignKeyName: "response_drafts_parent_fkey";
            columns: ["owner_id", "parent_id"];
            isOneToOne: false;
            referencedRelation: "response_drafts";
            referencedColumns: ["owner_id", "id"];
          },
        ];
      };
      review_decisions: {
        Row: {
          created_at: string;
          draft_id: string;
          id: string;
          outcome: string;
          owner_id: string;
          reason_code: string | null;
          review_attested: boolean;
          validation_version: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          draft_id: string;
          id?: string;
          outcome: string;
          owner_id: string;
          reason_code?: string | null;
          review_attested: boolean;
          validation_version?: string | null;
        };
        Update: {
          created_at?: string;
          draft_id?: string;
          id?: string;
          outcome?: string;
          owner_id?: string;
          reason_code?: string | null;
          review_attested?: boolean;
          validation_version?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "review_decisions_draft_fkey";
            columns: ["owner_id", "draft_id"];
            isOneToOne: true;
            referencedRelation: "response_drafts";
            referencedColumns: ["owner_id", "id"];
          },
        ];
      };
      run_results: {
        Row: {
          conversation_id: string;
          created_at: string;
          owner_id: string;
          position: number;
          run_id: string;
          seen_version: number;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          created_at?: string;
          owner_id: string;
          position: number;
          run_id: string;
          seen_version: number;
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          owner_id?: string;
          position?: number;
          run_id?: string;
          seen_version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "run_results_conversation_fkey";
            columns: ["owner_id", "conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["owner_id", "id"];
          },
          {
            foreignKeyName: "run_results_run_fkey";
            columns: ["owner_id", "run_id"];
            isOneToOne: false;
            referencedRelation: "discovery_runs";
            referencedColumns: ["owner_id", "id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      can_write_generated_draft: {
        Args: {
          p_assessment_id: string;
          p_conversation_id: string;
          p_expected_revision: number;
          p_owner_id: string;
          p_parent_id: string;
          p_source_version: number;
        };
        Returns: boolean;
      };
      check_draft_subject: {
        Args: {
          p_assessment_id: string;
          p_conversation_id: string;
          p_owner_id: string;
          p_run_id: string;
          p_source_version: number;
        };
        Returns: string;
      };
      finalize_discovery: {
        Args: {
          p_duplicate_count: number;
          p_error_code?: string;
          p_invalid_count: number;
          p_owner_id: string;
          p_records: Json;
          p_request_id: string;
          p_run_id: string;
        };
        Returns: boolean;
      };
      finish_draft_generation: {
        Args: {
          p_body?: string;
          p_error_code?: string;
          p_evidence_refs?: number[];
          p_execution_id: string;
          p_owner_id: string;
        };
        Returns: {
          draft_id: string;
          outcome: string;
          request_id: string;
        }[];
      };
      readiness_probe: { Args: Record<PropertyKey, never>; Returns: boolean };
      record_assessment: {
        Args: {
          p_conversation_id: string;
          p_eligibility: string;
          p_engine: string;
          p_evidence: Json;
          p_input_hash: string;
          p_intent: string;
          p_operation_key: string;
          p_owner_id: string;
          p_policy_version: string;
          p_reason_codes: string[];
          p_relevance: string;
          p_request_id: string;
          p_run_id: string;
          p_source_version: number;
        };
        Returns: {
          assessment_id: string;
          outcome: string;
        }[];
      };
      record_draft_review: {
        Args: {
          p_action: string;
          p_body?: string;
          p_draft_id: string;
          p_expected_revision: number;
          p_input_hash: string;
          p_operation_key: string;
          p_owner_id: string;
          p_reason_code?: string;
          p_request_id: string;
          p_review_attested?: boolean;
        };
        Returns: {
          decision_id: string;
          draft_id: string;
          outcome: string;
          request_id: string;
        }[];
      };
      reserve_discovery: {
        Args: {
          p_input_hash: string;
          p_operation_key: string;
          p_owner_id: string;
          p_provider_key: string;
          p_query_text: string;
          p_request_id: string;
          p_retry_of?: string;
        };
        Returns: {
          outcome: string;
          retry_after_seconds: number;
          run_id: string;
        }[];
      };
      reserve_draft_generation: {
        Args: {
          p_assessment_id: string;
          p_conversation_id: string;
          p_engine: string;
          p_expected_revision?: number;
          p_input_hash: string;
          p_model_id: string;
          p_operation_key: string;
          p_owner_id: string;
          p_parent_id?: string;
          p_prompt_version: string;
          p_request_id: string;
          p_run_id: string;
          p_source_version: number;
        };
        Returns: {
          draft_id: string;
          execution_id: string;
          outcome: string;
          request_id: string;
          retry_after_seconds: number;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
