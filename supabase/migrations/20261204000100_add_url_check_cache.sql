alter table public.url_analyses
  add column if not exists cache_expires_at timestamptz;
