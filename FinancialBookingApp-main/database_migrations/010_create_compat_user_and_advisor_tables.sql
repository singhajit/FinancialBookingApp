-- 010_create_compat_user_and_advisor_tables.sql
-- Create compatibility tables expected by the frontend and functions

-- Create `user_profiles` as a table compatible with `profiles` if it doesn't exist
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  avatar_url text,
  role text NOT NULL DEFAULT 'client',
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Copy existing data from `profiles` if any
INSERT INTO public.user_profiles (id, email, full_name, avatar_url, role, metadata, created_at, updated_at)
SELECT id, email, full_name, avatar_url, role, metadata, created_at, updated_at
FROM public.profiles
ON CONFLICT (id) DO NOTHING;

-- Create `advisor_profiles` table compatible with `advisors`
CREATE TABLE IF NOT EXISTS public.advisor_profiles (
  id uuid PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  headline text,
  bio text,
  specialties text[] DEFAULT '{}',
  hourly_rate numeric(10,2),
  rating numeric(3,2) DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Copy existing advisor data
INSERT INTO public.advisor_profiles (id, headline, bio, specialties, hourly_rate, rating, created_at, updated_at)
SELECT id, headline, bio, specialties, hourly_rate, rating, created_at, updated_at
FROM public.advisors
ON CONFLICT (id) DO NOTHING;
