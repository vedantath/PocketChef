-- Dietary requirements a recipe was generated for. The list matches DIETARY_TAGS in recipe.ts.
alter table public.recipes add column dietary_tags text[] not null default '{}';

alter table public.recipes add constraint recipes_dietary_tags check (
  cardinality(dietary_tags) <= 11
  and dietary_tags <@ array[
    'vegetarian', 'vegan', 'gluten-free', 'dairy-free', 'egg-free', 'nut-free',
    'peanut-free', 'soy-free', 'fish-free', 'shellfish-free', 'sesame-free'
  ]::text[]
);

grant insert (dietary_tags) on public.recipes to authenticated;
