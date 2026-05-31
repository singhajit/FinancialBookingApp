-- 002_advisor_profiles_and_availability.sql

-- Advisors table: extension of `profiles`
CREATE TABLE IF NOT EXISTS public.advisors (
  id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  headline text,
  bio text,
  specialties text[] DEFAULT '{}',
  hourly_rate numeric(10,2),
  rating numeric(3,2) DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS advisors_rating_idx ON public.advisors (rating);

-- Availability slots for advisors
CREATE TABLE IF NOT EXISTS public.advisor_availability (
  id bigserial PRIMARY KEY,
  advisor_id uuid REFERENCES public.advisors(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday
  start_time time NOT NULL,
  end_time time NOT NULL,
  timezone text NOT NULL DEFAULT 'UTC',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Update timestamps
CREATE OR REPLACE FUNCTION public.advisors_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_advisors_updated_at
  BEFORE UPDATE ON public.advisors
  FOR EACH ROW EXECUTE FUNCTION public.advisors_updated_at();
