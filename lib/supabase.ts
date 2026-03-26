import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Client-side Supabase client (uses anon key, subject to RLS)
export function createBrowserClient() {
  return createClient(supabaseUrl, supabaseAnonKey);
}

// Server-side Supabase client (uses service role key, bypasses RLS)
// Only use in API routes and server components
export function createServerClient() {
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });
}

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          clerk_id: string;
          name: string | null;
          email: string;
          onboarding_complete: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["users"]["Row"], "id" | "created_at" | "updated_at">;
      };
      role_fit_assessments: {
        Row: {
          id: string;
          user_id: string;
          inputs: Record<string, unknown>;
          results: Record<string, unknown>;
          confirmed_sub_role: string | null;
          skill_gap_matrix: Record<string, string> | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["role_fit_assessments"]["Row"], "id" | "created_at">;
      };
      roadmaps: {
        Row: {
          id: string;
          user_id: string;
          assessment_id: string;
          sub_role: string;
          skill_gap_matrix: Record<string, string>;
          hours_per_week: number;
          target_tier: string | null;
          total_weeks: number;
          current_week: number;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["roadmaps"]["Row"], "id" | "created_at" | "updated_at">;
      };
      roadmap_weeks: {
        Row: {
          id: string;
          roadmap_id: string;
          week_number: number;
          focus_skill: string;
          objectives: string[];
        };
        Insert: Omit<Database["public"]["Tables"]["roadmap_weeks"]["Row"], "id">;
      };
      activities: {
        Row: {
          id: string;
          week_id: string;
          title: string;
          resource_id: string | null;
          skill_tag: string;
          time_estimate: number;
          weight: number;
          activity_type: string;
          sort_order: number;
        };
        Insert: Omit<Database["public"]["Tables"]["activities"]["Row"], "id">;
      };
      activity_completions: {
        Row: {
          id: string;
          activity_id: string;
          user_id: string;
          roadmap_id: string;
          completed_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["activity_completions"]["Row"], "id" | "completed_at">;
      };
      resources: {
        Row: {
          id: string;
          title: string;
          source: string;
          url: string;
          resource_type: string;
          skill_tags: string[];
          sub_role_tags: string[];
          estimated_time: number;
          quality_rating: number;
          description: string;
          embedding: number[] | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["resources"]["Row"], "created_at">;
      };
    };
  };
};
