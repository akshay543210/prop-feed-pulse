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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string | null
          details: Json | null
          id: string
          target_id: string | null
          target_table: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          target_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          target_id?: string | null
          target_table?: string | null
        }
        Relationships: []
      }
      case_votes: {
        Row: {
          case_id: string
          created_at: string
          id: string
          user_id: string
          vote_type: Database["public"]["Enums"]["vote_type"]
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          id?: string
          user_id: string
          vote_type: Database["public"]["Enums"]["vote_type"]
        }
        Update: {
          case_id?: string
          created_at?: string
          id?: string
          user_id?: string
          vote_type?: Database["public"]["Enums"]["vote_type"]
        }
        Relationships: [
          {
            foreignKeyName: "case_votes_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "payout_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      firm_follows: {
        Row: {
          created_at: string
          firm_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          firm_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          firm_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "firm_follows_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
        ]
      }
      firms: {
        Row: {
          demo: boolean
          source: string | null
          effective: string | null
          approvals_count: number
          created_at: string
          denials_count: number
          description: string | null
          id: string
          logo_url: string | null
          name: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          demo?: boolean
          source?: string | null
          effective?: string | null
          approvals_count?: number
          created_at?: string
          denials_count?: number
          description?: string | null
          id?: string
          logo_url?: string | null
          name: string
          website?: string | null
        }
        Update: {
          demo?: boolean
          source?: string | null
          effective?: string | null
          approvals_count?: number
          created_at?: string
          denials_count?: number
          description?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          website?: string | null
        }
        Relationships: []
      }
      payout_cases: {
        Row: {
          market: string | null
          plan: string | null
          currency: string | null
          alias: string | null
          purchase: string | null
          request: string | null
          merged_into: string | null
          stage: string
          posting: boolean
          social: boolean
          revision: number
          amount: number | null
          created_at: string
          firm_id: string
          flags_count: number
          id: string
          notes: string | null
          payout_date: string | null
          proof_type: Database["public"]["Enums"]["case_proof_type"]
          screenshot_url: string | null
          status: string
          twitter_link: string | null
          upvotes_count: number
          user_id: string | null
          verification_status: Database["public"]["Enums"]["case_verification_status"]
        }
        ComputedFields: never
        Insert: {
          market?: string | null
          plan?: string | null
          currency?: string | null
          alias?: string | null
          purchase?: string | null
          request?: string | null
          merged_into?: string | null
          stage?: string
          posting?: boolean
          social?: boolean
          revision?: number
          amount?: number | null
          created_at?: string
          firm_id: string
          flags_count?: number
          id?: string
          notes?: string | null
          payout_date?: string | null
          proof_type?: Database["public"]["Enums"]["case_proof_type"]
          screenshot_url?: string | null
          status: string
          twitter_link?: string | null
          upvotes_count?: number
          user_id?: string | null
          verification_status?: Database["public"]["Enums"]["case_verification_status"]
        }
        Update: {
          market?: string | null
          plan?: string | null
          currency?: string | null
          alias?: string | null
          purchase?: string | null
          request?: string | null
          merged_into?: string | null
          stage?: string
          posting?: boolean
          social?: boolean
          revision?: number
          amount?: number | null
          created_at?: string
          firm_id?: string
          flags_count?: number
          id?: string
          notes?: string | null
          payout_date?: string | null
          proof_type?: Database["public"]["Enums"]["case_proof_type"]
          screenshot_url?: string | null
          status?: string
          twitter_link?: string | null
          upvotes_count?: number
          user_id?: string | null
          verification_status?: Database["public"]["Enums"]["case_verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payout_cases_firm_id_fkey"
            columns: ["firm_id"]
            isOneToOne: false
            referencedRelation: "firms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          banned: boolean | null
          created_at: string | null
          email: string | null
          id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          banned?: boolean | null
          created_at?: string | null
          email?: string | null
          id: string
          username?: string | null
        }
        Update: {
          banned?: boolean | null
          created_at?: string | null
          email?: string | null
          id?: string
          username?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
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
      pfk_reader: { Args: { cid: string }; Returns: boolean }
      compute_case_verification: {
        Args: {
          _flags: number
          _proof_type: Database["public"]["Enums"]["case_proof_type"]
          _upvotes: number
        }
        Returns: Database["public"]["Enums"]["case_verification_status"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      log_audit: {
        Args: {
          p_action: string
          p_details?: Json
          p_target_id: string
          p_target_table: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "super_admin" | "admin" | "moderator" | "user"
      case_proof_type: "screenshot" | "screenshot_and_social"
      case_verification_status:
        | "pending"
        | "verified"
        | "community_confirmed"
        | "disputed"
      vote_type: "upvote" | "flag"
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
      app_role: ["super_admin", "admin", "moderator", "user"],
      case_proof_type: ["screenshot", "screenshot_and_social"],
      case_verification_status: [
        "pending",
        "verified",
        "community_confirmed",
        "disputed",
      ],
      vote_type: ["upvote", "flag"],
    },
  },
} as const
