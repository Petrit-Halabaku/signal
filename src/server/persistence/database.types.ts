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
          entity_id: string;
          entity_kind: string;
          expires_at: string;
          from_state: string | null;
          id: string;
          input_hash: string | null;
          operation_key: string | null;
          owner_id: string;
          reason_code: string | null;
          request_id: string;
          to_state: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          entity_id: string;
          entity_kind: string;
          expires_at?: string;
          from_state?: string | null;
          id?: string;
          input_hash?: string | null;
          operation_key?: string | null;
          owner_id: string;
          reason_code?: string | null;
          request_id: string;
          to_state: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          entity_id?: string;
          entity_kind?: string;
          expires_at?: string;
          from_state?: string | null;
          id?: string;
          input_hash?: string | null;
          operation_key?: string | null;
          owner_id?: string;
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
