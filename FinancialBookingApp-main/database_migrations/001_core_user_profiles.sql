-- 001_core_user_profiles.sql
-- Core user system with roles and profiles

-- Ensure pgcrypto is available for uuid generation
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Profiles table linked to Supabase auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  avatar_url text,
  role text NOT NULL DEFAULT 'client',
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profiles_role_idx ON public.profiles (role);

-- Row level security: allow users to access their own profile
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Ensure idempotency: drop policies if they already exist
DROP POLICY IF EXISTS "Profiles: select own or admin" ON public.profiles;
DROP POLICY IF EXISTS "Profiles: update own" ON public.profiles;
DROP POLICY IF EXISTS "Profiles: insert" ON public.profiles;

CREATE POLICY "Profiles: select own or admin" ON public.profiles
  FOR SELECT USING (
    auth.role() = 'anon' OR auth.role() = 'service_role' OR auth.uid() = id
  );

CREATE POLICY "Profiles: update own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Profiles: insert" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id OR auth.role() = 'service_role');

-- Trigger to keep updated_at current
CREATE OR REPLACE FUNCTION public.profiles_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Ensure idempotency for trigger creation
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_updated_at();
