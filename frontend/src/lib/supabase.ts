// src/lib/supabase.ts
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Faltam variáveis de ambiente VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  realtime: { params: { eventsPerSecond: 10 } },
});

export type Profile = {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role: "admin" | "worker";
  team_id: number | null;
  push_token: string | null;
  push_enabled: boolean;
  email_enabled: boolean;
  preferences: Record<string, unknown>;
};

export type Team = {
  id: number;
  name: string;
  description: string;
  approval_required: boolean;
  descanso_min_horas: number;
  max_horas_semana: number;
  max_noites_seguidas: number;
  custom_constraints: CustomConstraint[];
};

export type CustomConstraint = {
  type: "min_certification" | "min_seniority" | "min_skill";
  value: string | number;
  hard: boolean;
  label?: string;
};

export type Worker = {
  id: number;
  team_id: number;
  name: string;
  email: string;
  phone: string;
  contract_hours: number;
  seniority: number;
  certifications: string[];
  skills: string[];
};

export type ShiftType = {
  id: number;
  team_id: number;
  name: string;
  start_time: string;
  end_time: string;
  color: string;
  is_night_shift: boolean;
};

export type Schedule = {
  id: number;
  team_id: number;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  status: "draft" | "published" | "archived";
  created_by: string;
  created_at: string;
};

export type ScheduleShift = {
  id: number;
  schedule_id: number;
  worker_id: number;
  shift_type_id: number;
  shift_date: string;
  notes: string;
  workers?: Worker;
  shift_types?: ShiftType;
};

export type Notification = {
  id: number;
  team_id: number;
  user_id: string;
  title: string;
  body: string;
  type: string;
  data: Record<string, unknown>;
  read: boolean;
  sent_at: string;
};

export type GenerationLog = {
  id: number;
  schedule_id: number;
  team_id: number;
  algorithm: string;
  start_time: string;
  end_time: string;
  total_shifts: number;
  coverage_rate: number;
  balance_score: number;
  rule_violations: number;
  fitness_score: number;
  is_published: boolean;
  created_at: string;
};
