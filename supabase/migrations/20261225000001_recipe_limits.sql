-- The app only sends well-formed recipes, but anyone signed in can call the API directly.

create function public.is_text_array(value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(value) <> 'array' then false
    else not jsonb_path_exists(value, '$[*] ? (@.type() != "string")')
  end;
$$;

-- NOT VALID: enforced for new writes without failing on rows that already exist.
alter table public.recipes
  add constraint recipes_title_size check (char_length(title) <= 200) not valid,
  add constraint recipes_ingredients_shape check (
    public.is_text_array(ingredients) and octet_length(ingredients::text) <= 20000) not valid,
  add constraint recipes_instructions_shape check (
    public.is_text_array(instructions) and octet_length(instructions::text) <= 40000) not valid,
  add constraint recipes_macros_size check (octet_length(macros::text) <= 1000) not valid,
  add constraint recipes_labels_size check (
    char_length(meal_type) <= 20 and char_length(complexity) <= 20) not valid,
  add constraint recipes_numbers check (
    servings between 1 and 100
    and est_time_minutes between 0 and 100000
    and calories between 0 and 100000) not valid;

-- Clients choose content only. id and created_at come from column defaults,
-- so nobody can pin a recipe to the top of the feed by dating it in the future.
revoke insert, update on public.recipes from authenticated;
grant insert (user_id, source_recipe_id, title, ingredients, instructions, meal_type,
              complexity, servings, est_time_minutes, calories, macros)
  on public.recipes to authenticated;
grant update (is_public) on public.recipes to authenticated;

create function public.limit_recipes_per_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.recipes r where r.user_id = new.user_id) >= 500 then
    raise exception 'You can save up to 500 recipes. Delete some to add more.';
  end if;
  return new;
end;
$$;

revoke execute on function public.limit_recipes_per_user() from public, anon, authenticated;

create trigger recipes_per_user_limit
  before insert on public.recipes
  for each row execute function public.limit_recipes_per_user();
