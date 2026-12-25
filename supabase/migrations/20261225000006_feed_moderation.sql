-- Feed moderation: users report recipes and block authors; the maintainer hides recipes.

create table public.recipe_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  reason text not null check (reason in ('unsafe', 'offensive', 'spam', 'other')),
  details text check (char_length(details) <= 500),
  created_at timestamptz not null default now(),
  unique (reporter_id, recipe_id)
);
create index recipe_reports_recipe_idx on public.recipe_reports (recipe_id);

-- Clients can file a report, never read one.
alter table public.recipe_reports enable row level security;
revoke all on public.recipe_reports from anon, authenticated;
grant insert (reporter_id, recipe_id, reason, details) on public.recipe_reports to authenticated;

create policy "Report other people's public recipes" on public.recipe_reports
  for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (
      select 1 from public.recipes r
      where r.id = recipe_id and r.is_public and r.user_id <> (select auth.uid())
    )
  );

create table public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon, authenticated;
grant select, delete on public.user_blocks to authenticated;
grant insert (blocker_id, blocked_id) on public.user_blocks to authenticated;

create policy "Read own blocks" on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
create policy "Add own blocks" on public.user_blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "Remove own blocks" on public.user_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

-- Set by the maintainer only: clients have no insert or update grant on it.
alter table public.recipes add column hidden_at timestamptz;

drop policy "Read own or public recipes" on public.recipes;
create policy "Read own or visible public recipes" on public.recipes
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      is_public
      and hidden_at is null
      and not exists (
        select 1 from public.user_blocks b
        where b.blocker_id = (select auth.uid()) and b.blocked_id = recipes.user_id
      )
    )
  );
