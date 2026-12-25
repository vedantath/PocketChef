begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(21);

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local', '{"display_name":"A"}'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local', '{}');

select is((select count(*) from public.profiles
           where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'))::int,
          2, 'signup creates a profile');

insert into public.recipes (id, user_id, title, ingredients, instructions, is_public) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'A private', '[]', '[]', false),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'A public', '[]', '[]', true);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid, true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');

select results_eq('select title from public.recipes order by title', array['A public'],
                  'another user sees only public recipes');

update public.recipes set is_public = false;
delete from public.recipes;

select results_eq('select id from public.profiles',
                  array['22222222-2222-2222-2222-222222222222'::uuid], 'a user sees only their own profile');

update public.profiles set display_name = 'changed';
delete from public.profiles where id = '11111111-1111-1111-1111-111111111111';

select throws_ok(
  $$insert into public.recipes (user_id, title, ingredients, instructions)
    values ('11111111-1111-1111-1111-111111111111', 'forged', '[]', '[]')$$,
  '42501', null, 'cannot insert a recipe for someone else');

select lives_ok(
  $$insert into public.recipes (user_id, title, ingredients, instructions, source_recipe_id)
    values ('22222222-2222-2222-2222-222222222222', 'copy', '[]', '[]', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
  'can save a copy');

select throws_ok(
  $$insert into public.recipes (user_id, title, ingredients, instructions, source_recipe_id)
    values ('22222222-2222-2222-2222-222222222222', 'copy', '[]', '[]', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
  '23505', null, 'cannot save the same recipe twice');

select throws_ok(
  $$update public.recipes set user_id = '11111111-1111-1111-1111-111111111111' where title = 'copy'$$,
  '42501', null, 'cannot hand a recipe to someone else');

select throws_ok($$select public.consume_generation_credit('22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'clients cannot call the quota function');
select throws_ok('select * from public.generation_credits', '42501', null, 'clients cannot read quotas');

select throws_ok(
  $$insert into public.recipes (user_id, title, ingredients, instructions)
    values ('22222222-2222-2222-2222-222222222222', 'bad', '{"x":1}', '[]')$$,
  '23514', null, 'ingredients must be a list');

select throws_ok(
  $$insert into public.recipes (user_id, title, ingredients, instructions)
    values ('22222222-2222-2222-2222-222222222222', 'bad', '[]', '[{}]')$$,
  '23514', null, 'instructions must be text');

select throws_ok(
  $$insert into public.recipes (user_id, title, ingredients, instructions)
    values ('22222222-2222-2222-2222-222222222222', repeat('x', 201), '[]', '[]')$$,
  '23514', null, 'titles are limited');

select throws_ok(
  $$insert into public.recipes (user_id, title, ingredients, instructions, created_at)
    values ('22222222-2222-2222-2222-222222222222', 'pinned', '[]', '[]', '9999-01-01')$$,
  '42501', null, 'clients cannot choose the creation date');

select throws_ok($$update public.recipes set title = 'x' where title = 'copy'$$,
  '42501', null, 'only sharing can be changed');

select lives_ok($$update public.recipes set is_public = true where title = 'copy'$$, 'can share own recipe');
update public.recipes set is_public = false where title = 'copy';

reset role;
select results_eq(
  $$select display_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'$$,
  array['A'], 'another user cannot change or delete a profile');
select is((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), true,
          'row level security is on for profiles');
select results_eq(
  $$select title from public.recipes where user_id = '11111111-1111-1111-1111-111111111111' order by title$$,
  array['A private', 'A public'], 'another user cannot delete');

set local role anon;
select throws_ok('select * from public.recipes', '42501', null, 'signed-out visitors cannot read recipes');
select throws_ok('select * from public.profiles', '42501', null, 'signed-out visitors cannot read profiles');

set local role authenticated;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select is((select count(*) from public.recipes)::int, 2, 'owner sees own recipes, not others'' private copies');

select * from finish();
rollback;
