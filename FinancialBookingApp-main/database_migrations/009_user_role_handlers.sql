-- 009_user_role_handlers.sql

-- Create a handler that inserts a profile row when a new auth user is created
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- Prefer inserting into `user_profiles` (compat table) to avoid RLS on `profiles`
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_profiles') THEN
    IF NOT EXISTS (SELECT 1 FROM public.user_profiles WHERE id = NEW.id) THEN
      INSERT INTO public.user_profiles (id, email, full_name, role, metadata, created_at, updated_at)
      VALUES (NEW.id, NEW.email, NEW.user_metadata ->> 'full_name', COALESCE(NEW.user_metadata ->> 'role', 'client'), NEW.user_metadata, now(), now())
      ON CONFLICT (id) DO NOTHING;
    END IF;
  ELSE
    -- Fallback to inserting into `profiles` if `user_profiles` doesn't exist
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.id) THEN
      INSERT INTO public.profiles (id, email, full_name, role, created_at, updated_at)
      VALUES (NEW.id, NEW.email, NEW.user_metadata ->> 'full_name', COALESCE(NEW.user_metadata ->> 'role', 'client'), now(), now());
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger on auth.users (Supabase built-in auth schema)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t JOIN pg_class c ON t.tgrelid = c.oid WHERE t.tgname = 'tg_auth_insert_profile'
  ) THEN
    CREATE TRIGGER tg_auth_insert_profile
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
  END IF;
END;
$$;
