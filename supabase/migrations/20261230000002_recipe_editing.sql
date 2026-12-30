-- Owners edit saved recipes and add photos through the edit-recipe Edge Function, so text and
-- photos on shared recipes are checked. Clients get no new write access to recipes.

-- Lets the server write only if the recipe is still the one it checked.
alter table public.recipes add column revision integer not null default 0;

create function public.bump_recipe_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.title, new.ingredients, new.instructions, new.dietary_tags, new.calories, new.macros, new.image_url)
    is distinct from
    (old.title, old.ingredients, old.instructions, old.dietary_tags, old.calories, old.macros, old.image_url)
  then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$;

create trigger recipes_bump_revision
  before update on public.recipes
  for each row execute function public.bump_recipe_revision();

-- Photos. The bucket is public, so anyone with a photo's unguessable link can open it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', true, 512000, array['image/jpeg']);

-- Files live in "<user id>/". There is deliberately no insert or update policy: only the
-- Edge Function uploads, so a photo cannot be swapped after it was checked.
create policy "Read own recipe images" on storage.objects
  for select to authenticated
  using (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Delete own recipe images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
