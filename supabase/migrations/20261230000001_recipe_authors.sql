-- The feed shows who shared each recipe. profiles stays readable by its owner only; this view
-- exposes the name, and nothing else, of authors with a recipe in the feed.

-- Not security_invoker: it has to read other users' profiles past row level security, so what
-- it selects is all that signed-in users can see.
create view public.recipe_authors with (security_barrier) as
  select p.id, left(btrim(p.display_name), 50) as display_name
  from public.profiles p
  where btrim(p.display_name) <> ''
    and exists (
      select 1 from public.recipes r
      where r.user_id = p.id and r.is_public and r.hidden_at is null
    );

-- A view this simple is writable and would write past row level security, so read only.
revoke all on public.recipe_authors from anon, authenticated;
grant select on public.recipe_authors to authenticated;
