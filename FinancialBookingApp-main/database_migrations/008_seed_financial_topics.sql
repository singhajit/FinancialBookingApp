-- 008_seed_financial_topics.sql

CREATE TABLE IF NOT EXISTS public.financial_topics (
  id serial PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Seed some initial topics
INSERT INTO public.financial_topics (slug, name, description)
VALUES
  ('budgeting','Budgeting','Basics of budgeting and expense tracking'),
  ('investing','Investing','Intro to investments and portfolios'),
  ('retirement','Retirement Planning','Planning for retirement savings'),
  ('taxes','Taxes','Basic tax guidance and planning')
ON CONFLICT (slug) DO NOTHING;
