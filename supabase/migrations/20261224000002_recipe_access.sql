-- Recipes: signed-in users only; read own or public, write own.

drop policy "Read public recipes" on public.recipes;
drop policy "Users can read own recipes" on public.recipes;
drop policy "Users can insert own recipes" on public.recipes;
drop policy "Users can update own recipes" on public.recipes;
drop policy "Users can delete own recipes" on public.recipes;

create policy "Read own or public recipes" on public.recipes
  for select to authenticated
  using (user_id = (select auth.uid()) or is_public);

create policy "Insert own recipes" on public.recipes
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Update own recipes" on public.recipes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Delete own recipes" on public.recipes
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.recipes, public.profiles from anon;
revoke truncate, references, trigger on public.recipes, public.profiles from authenticated;

alter table public.recipes alter column user_id set not null;

-- A feed recipe can be copied into a user's own recipes once.
alter table public.recipes
  add column source_recipe_id uuid references public.recipes (id) on delete set null;
alter table public.recipes
  add constraint recipes_user_source_key unique (user_id, source_recipe_id);
create index recipes_source_idx on public.recipes (source_recipe_id);
