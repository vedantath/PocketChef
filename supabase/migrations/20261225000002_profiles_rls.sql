-- The policies on profiles have no effect until row level security is on. Without it any
-- signed-in user could change or delete another profile, and with it that user's recipes.
alter table public.profiles enable row level security;
