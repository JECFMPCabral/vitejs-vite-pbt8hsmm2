/*
  # Initial Schema for Shift Roster Manager

  ## New Tables
    
  1. `profiles`
    - `id` (uuid, primary key)
    - `user_id` (uuid, references auth.users)
    - `name` (text)
    - `email` (text)
    - `role` (text: admin or worker)
    - `team_id` (integer, references teams)
    - `push_token` (text, nullable)
    - `push_enabled` (boolean, default false)
    - `email_enabled` (boolean, default false)
    - `preferences` (jsonb, default {})
    
  2. `teams`
    - `id` (serial, primary key)
    - `name` (text)
    - `description` (text)
    - `approval_required` (boolean, default true)
    - `descanso_min_horas` (integer, default 11)
    - `max_horas_semana` (integer, default 48)
    - `max_noites_seguidas` (integer, default 3)
    - `custom_constraints` (jsonb, default [])
    
  3. `workers`
    - `id` (serial, primary key)
    - `team_id` (integer, references teams)
    - `name` (text)
    - `email` (text)
    - `phone` (text)
    - `contract_hours` (integer, default 40)
    - `seniority` (integer, default 0)
    - `certifications` (text[], default [])
    - `skills` (text[], default [])
    
  4. `shift_types`
    - `id` (serial, primary key)
    - `team_id` (integer, references teams)
    - `name` (text)
    - `start_time` (time)
    - `end_time` (time)
    - `color` (text, default '#6366f1')
    - `is_night_shift` (boolean, default false)
    
  5. `schedules`
    - `id` (serial, primary key)
    - `team_id` (integer, references teams)
    - `title` (text)
    - `description` (text)
    - `start_date` (date)
    - `end_date` (date)
    - `status` (text: draft, published, archived)
    - `created_by` (uuid, references auth.users)
    - `created_at` (timestamptz, default now())
    
  6. `schedule_shifts`
    - `id` (serial, primary key)
    - `schedule_id` (integer, references schedules)
    - `worker_id` (integer, references workers)
    - `shift_type_id` (integer, references shift_types)
    - `shift_date` (date)
    - `notes` (text)
    
  7. `shift_swaps`
    - `id` (serial, primary key)
    - `schedule_shift_id` (integer, references schedule_shifts)
    - `requester_id` (uuid, references auth.users)
    - `proposed_worker_id` (integer, references workers, nullable)
    - `proposed_shift_id` (integer, references schedule_shifts, nullable)
    - `status` (text: pending, approved, rejected)
    - `reason` (text)
    - `created_at` (timestamptz, default now())
    
  8. `notifications`
    - `id` (serial, primary key)
    - `team_id` (integer, references teams)
    - `user_id` (uuid, references auth.users)
    - `title` (text)
    - `body` (text)
    - `type` (text)
    - `data` (jsonb, default {})
    - `read` (boolean, default false)
    - `sent_at` (timestamptz, default now())
    
  9. `schedule_generation_logs`
    - `id` (serial, primary key)
    - `schedule_id` (integer, references schedules)
    - `team_id` (integer, references teams)
    - `algorithm` (text)
    - `start_time` (timestamptz)
    - `end_time` (timestamptz)
    - `total_shifts` (integer, default 0)
    - `coverage_rate` (numeric, default 0)
    - `balance_score` (numeric, default 0)
    - `rule_violations` (integer, default 0)
    - `fitness_score` (numeric, default 0)
    - `is_published` (boolean, default false)
    - `created_at` (timestamptz, default now())

  ## Security
    - Enable RLS on all tables
    - Add policies for authenticated users based on team membership and role
*/

-- Create teams table first
CREATE TABLE IF NOT EXISTS teams (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  approval_required BOOLEAN DEFAULT true,
  descanso_min_horas INTEGER DEFAULT 11,
  max_horas_semana INTEGER DEFAULT 48,
  max_noites_seguidas INTEGER DEFAULT 3,
  custom_constraints JSONB DEFAULT '[]'::jsonb
);

ALTER TABLE teams ENABLE ROW LEVEL SECURITY;

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'worker' CHECK (role IN ('admin', 'worker')),
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  push_token TEXT,
  push_enabled BOOLEAN DEFAULT false,
  email_enabled BOOLEAN DEFAULT false,
  preferences JSONB DEFAULT '{}'::jsonb
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create workers table
CREATE TABLE IF NOT EXISTS workers (
  id SERIAL PRIMARY KEY,
  team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  contract_hours INTEGER DEFAULT 40,
  seniority INTEGER DEFAULT 0,
  certifications TEXT[] DEFAULT ARRAY[]::TEXT[],
  skills TEXT[] DEFAULT ARRAY[]::TEXT[]
);

ALTER TABLE workers ENABLE ROW LEVEL SECURITY;

-- Create shift_types table
CREATE TABLE IF NOT EXISTS shift_types (
  id SERIAL PRIMARY KEY,
  team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  start_time TIME NOT NULL DEFAULT '08:00',
  end_time TIME NOT NULL DEFAULT '16:00',
  color TEXT DEFAULT '#6366f1',
  is_night_shift BOOLEAN DEFAULT false
);

ALTER TABLE shift_types ENABLE ROW LEVEL SECURITY;

-- Create schedules table
CREATE TABLE IF NOT EXISTS schedules (
  id SERIAL PRIMARY KEY,
  team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE schedules ENABLE ROW LEVEL SECURITY;

-- Create schedule_shifts table
CREATE TABLE IF NOT EXISTS schedule_shifts (
  id SERIAL PRIMARY KEY,
  schedule_id INTEGER REFERENCES schedules(id) ON DELETE CASCADE NOT NULL,
  worker_id INTEGER REFERENCES workers(id) ON DELETE CASCADE NOT NULL,
  shift_type_id INTEGER REFERENCES shift_types(id) ON DELETE CASCADE NOT NULL,
  shift_date DATE NOT NULL,
  notes TEXT DEFAULT ''
);

ALTER TABLE schedule_shifts ENABLE ROW LEVEL SECURITY;

-- Create shift_swaps table
CREATE TABLE IF NOT EXISTS shift_swaps (
  id SERIAL PRIMARY KEY,
  schedule_shift_id INTEGER REFERENCES schedule_shifts(id) ON DELETE CASCADE NOT NULL,
  requester_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  proposed_worker_id INTEGER REFERENCES workers(id) ON DELETE SET NULL,
  proposed_shift_id INTEGER REFERENCES schedule_shifts(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reason TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE shift_swaps ENABLE ROW LEVEL SECURITY;

-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  body TEXT DEFAULT '',
  type TEXT NOT NULL,
  data JSONB DEFAULT '{}'::jsonb,
  read BOOLEAN DEFAULT false,
  sent_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Create schedule_generation_logs table
CREATE TABLE IF NOT EXISTS schedule_generation_logs (
  id SERIAL PRIMARY KEY,
  schedule_id INTEGER REFERENCES schedules(id) ON DELETE CASCADE NOT NULL,
  team_id INTEGER REFERENCES teams(id) ON DELETE CASCADE NOT NULL,
  algorithm TEXT NOT NULL,
  start_time TIMESTAMPTZ DEFAULT now(),
  end_time TIMESTAMPTZ,
  total_shifts INTEGER DEFAULT 0,
  coverage_rate NUMERIC DEFAULT 0,
  balance_score NUMERIC DEFAULT 0,
  rule_violations INTEGER DEFAULT 0,
  fitness_score NUMERIC DEFAULT 0,
  is_published BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE schedule_generation_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for teams
CREATE POLICY "Users can view their team"
  ON teams FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = teams.id
    )
  );

CREATE POLICY "Admins can update their team"
  ON teams FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = teams.id
      AND profiles.role = 'admin'
    )
  );

-- RLS Policies for profiles
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- RLS Policies for workers
CREATE POLICY "Users can view workers in their team"
  ON workers FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = workers.team_id
    )
  );

CREATE POLICY "Admins can insert workers"
  ON workers FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = workers.team_id
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update workers"
  ON workers FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = workers.team_id
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete workers"
  ON workers FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = workers.team_id
      AND profiles.role = 'admin'
    )
  );

-- RLS Policies for shift_types
CREATE POLICY "Users can view shift types in their team"
  ON shift_types FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = shift_types.team_id
    )
  );

CREATE POLICY "Admins can manage shift types"
  ON shift_types FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = shift_types.team_id
      AND profiles.role = 'admin'
    )
  );

-- RLS Policies for schedules
CREATE POLICY "Users can view schedules in their team"
  ON schedules FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = schedules.team_id
    )
  );

CREATE POLICY "Admins can manage schedules"
  ON schedules FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = schedules.team_id
      AND profiles.role = 'admin'
    )
  );

-- RLS Policies for schedule_shifts
CREATE POLICY "Users can view shifts in their team"
  ON schedule_shifts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM schedules s
      JOIN profiles p ON p.team_id = s.team_id
      WHERE s.id = schedule_shifts.schedule_id
      AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage shifts"
  ON schedule_shifts FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM schedules s
      JOIN profiles p ON p.team_id = s.team_id
      WHERE s.id = schedule_shifts.schedule_id
      AND p.user_id = auth.uid()
      AND p.role = 'admin'
    )
  );

-- RLS Policies for shift_swaps
CREATE POLICY "Users can view swaps in their team"
  ON shift_swaps FOR SELECT
  TO authenticated
  USING (
    requester_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Workers can create swap requests"
  ON shift_swaps FOR INSERT
  TO authenticated
  WITH CHECK (requester_id = auth.uid());

CREATE POLICY "Admins can update swap requests"
  ON shift_swaps FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- RLS Policies for notifications
CREATE POLICY "Users can view own notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can update own notifications"
  ON notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can insert notifications"
  ON notifications FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = notifications.team_id
      AND profiles.role = 'admin'
    )
  );

-- RLS Policies for schedule_generation_logs
CREATE POLICY "Users can view logs in their team"
  ON schedule_generation_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = schedule_generation_logs.team_id
    )
  );

CREATE POLICY "Admins can insert logs"
  ON schedule_generation_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.user_id = auth.uid()
      AND profiles.team_id = schedule_generation_logs.team_id
      AND profiles.role = 'admin'
    )
  );
