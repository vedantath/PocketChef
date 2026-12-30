begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(84);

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

select throws_ok($$update public.recipes set is_public = true where title = 'copy'$$,
  '42501', 'Update the app to share recipes.', 'clients cannot share without the check');
reset role;
update public.recipes set is_public = true where title = 'copy';
set local role authenticated;
select lives_ok($$update public.recipes set is_public = false where title = 'copy'$$,
  'can make own recipe private');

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

-- Network limit: several accounts behind one address share it.
reset role;
insert into public.ip_generation_credits (network, day, count) values
  ('203.0.113.7/32', (now() at time zone 'utc')::date, 40),
  ('2001:db8:0:1::/64', (now() at time zone 'utc')::date, 40),
  ('198.51.100.1/32', (now() at time zone 'utc')::date - 1, 40);
select is(public.consume_generation_credit('22222222-2222-2222-2222-222222222222', '203.0.113.7'),
          'ip_limit', 'a busy address is limited');
select is(public.consume_generation_credit('22222222-2222-2222-2222-222222222222', '2001:db8:0:1::abcd'),
          'ip_limit', 'IPv6 addresses share a /64 limit');
select is(public.consume_generation_credit('22222222-2222-2222-2222-222222222222', '198.51.100.1'),
          'ok', 'the limit resets daily');
select is(public.consume_generation_credit('22222222-2222-2222-2222-222222222222', 'not-an-ip'),
          'ok', 'a malformed address does not break generation');
select is((select count(*) from public.ip_generation_credits
           where day < (now() at time zone 'utc')::date)::int, 0, 'old addresses are deleted');
set local role authenticated;
select throws_ok('select * from public.ip_generation_credits', '42501', null, 'clients cannot read addresses');

-- Refunds give an attempt back, never below zero, and only the service role can ask.
select throws_ok($$select public.refund_generation_credit('22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'clients cannot refund themselves');
reset role;
delete from public.generation_credits;
delete from public.ip_generation_credits;
select is(public.consume_generation_credit('22222222-2222-2222-2222-222222222222', '192.0.2.1'),
          'ok', 'a credit is used before refunding');
select public.refund_generation_credit('22222222-2222-2222-2222-222222222222', '192.0.2.1');
select is((select count from public.generation_credits
           where user_id = '22222222-2222-2222-2222-222222222222'), 0, 'a refund returns the user credit');
select is((select count from public.ip_generation_credits where network = '192.0.2.1'), 0,
          'a refund returns the network credit');
select public.refund_generation_credit('22222222-2222-2222-2222-222222222222', '192.0.2.1');
select is((select count from public.generation_credits
           where user_id = '22222222-2222-2222-2222-222222222222'), 0, 'refunds never go below zero');
select lives_ok($$select public.refund_generation_credit('22222222-2222-2222-2222-222222222222', 'not-an-ip')$$,
  'a malformed address does not break a refund');

-- Publish attempts have their own daily limit.
set local role authenticated;
select throws_ok($$select public.consume_publish_credit('22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'clients cannot call the publish quota');
reset role;
delete from public.generation_credits;
select is(public.consume_publish_credit('22222222-2222-2222-2222-222222222222'), true,
          'a first publish is allowed');
update public.generation_credits set publish_count = 50;
select is(public.consume_publish_credit('22222222-2222-2222-2222-222222222222'), false,
          'publishing is limited per day');
set local role authenticated;

-- Reports, blocks and hidden recipes. User 1 owns a public recipe; user 2 is the other user.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select lives_ok($$insert into public.recipe_reports (reporter_id, recipe_id, reason)
  values ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000002', 'spam')$$,
  'can report a public recipe');
select throws_ok($$insert into public.recipe_reports (reporter_id, recipe_id, reason)
  values ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001', 'spam')$$,
  '42501', null, 'cannot report a private recipe');
select throws_ok($$insert into public.recipe_reports (reporter_id, recipe_id, reason)
  values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'spam')$$,
  '42501', null, 'cannot report as someone else');
select throws_ok('select * from public.recipe_reports', '42501', null, 'reports cannot be read');
select throws_ok($$insert into public.user_blocks (blocker_id, blocked_id)
  values ('22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222')$$,
  '23514', null, 'cannot block yourself');
select throws_ok($$insert into public.user_blocks (blocker_id, blocked_id)
  values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')$$,
  '42501', null, 'cannot block on behalf of someone else');
insert into public.user_blocks (blocker_id, blocked_id)
  values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111');
select is((select count(*) from public.recipes where id = 'aaaaaaaa-0000-0000-0000-000000000002')::int, 0,
          'a blocked author''s recipes disappear');
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select is((select count(*) from public.user_blocks)::int, 0, 'blocks are private');
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
delete from public.user_blocks;
select is((select count(*) from public.recipes where id = 'aaaaaaaa-0000-0000-0000-000000000002')::int, 1,
          'unblocking brings them back');
reset role;
update public.recipes set hidden_at = now() where id = 'aaaaaaaa-0000-0000-0000-000000000002';
set local role authenticated;
select is((select count(*) from public.recipes where id = 'aaaaaaaa-0000-0000-0000-000000000002')::int, 0,
          'a hidden recipe disappears for others');
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select is((select count(*) from public.recipes where id = 'aaaaaaaa-0000-0000-0000-000000000002')::int, 1,
          'its owner still sees it');
select throws_ok($$update public.recipes set hidden_at = null$$, '42501', null, 'owners cannot unhide');

-- Hiding reaches saved copies. User 2 saved 'copy' from the recipe hidden above.
reset role;
select isnt((select hidden_at from public.recipes where title = 'copy'), null,
            'a copy saved before the hide is hidden too');
update public.recipes set hidden_at = null where id = 'aaaaaaaa-0000-0000-0000-000000000002';
select is((select hidden_at from public.recipes where title = 'copy'), null, 'unhiding restores the copy');

-- A shared copy, and a copy of that copy.
update public.recipes set is_public = true where title = 'copy';
insert into public.recipes (user_id, title, ingredients, instructions, source_recipe_id)
  select '11111111-1111-1111-1111-111111111111', 'copy of copy', '[]', '[]', id
  from public.recipes where title = 'copy';
update public.recipes set hidden_at = now() where id = 'aaaaaaaa-0000-0000-0000-000000000002';
select isnt((select hidden_at from public.recipes where title = 'copy of copy'), null,
            'a copy of a copy is hidden');
set local role authenticated;
select is((select count(*) from public.recipes where title = 'copy')::int, 0,
          'an already shared copy leaves the feed');

-- Saving from a stale screen, after the hide.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
delete from public.recipes where title = 'copy';
select lives_ok(
  $$insert into public.recipes (user_id, title, ingredients, instructions, source_recipe_id)
    values ('22222222-2222-2222-2222-222222222222', 'late copy', '[]', '[]', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
  'a hidden recipe can still be saved');
select isnt((select hidden_at from public.recipes where title = 'late copy'), null,
            'but the new copy starts hidden');

reset role;
delete from public.recipes where id = 'aaaaaaaa-0000-0000-0000-000000000002';
select isnt((select hidden_at from public.recipes where title = 'late copy'), null,
            'deleting the original does not unhide its copies');
insert into public.recipes (user_id, title, ingredients, instructions)
  values ('22222222-2222-2222-2222-222222222222', 'unrelated', '[]', '[]');
select is((select hidden_at from public.recipes where title = 'unrelated'), null,
          'other recipes are not affected');

-- Dietary tags come from a fixed list.
set local role authenticated;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select lives_ok($$insert into public.recipes (user_id, title, ingredients, instructions, dietary_tags)
  values ('22222222-2222-2222-2222-222222222222', 'tagged', '[]', '[]', '{vegan,nut-free}')$$,
  'can save dietary tags');
select throws_ok($$insert into public.recipes (user_id, title, ingredients, instructions, dietary_tags)
  values ('22222222-2222-2222-2222-222222222222', 'bad', '[]', '[]', '{keto}')$$,
  '23514', null, 'unknown tags are rejected');
select throws_ok($$update public.recipes set dietary_tags = '{}' where title = 'tagged'$$,
  '42501', null, 'tags cannot change after saving');

-- Author names: the view shows the name of anyone with a recipe in the feed, and nothing else.
reset role;
update public.profiles set public_name = 'B' where id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select is((select count(*) from public.recipe_authors)::int, 0,
          'no name is shown without a recipe in the feed');
reset role;
insert into public.recipes (id, user_id, title, ingredients, instructions, is_public) values
  ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'A shared', '[]', '[]', true);
set local role authenticated;
select is((select count(*) from public.recipe_authors)::int, 0,
          'a signup name is not shown until it is checked');
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select throws_ok($$update public.profiles set public_name = 'x' where id = '11111111-1111-1111-1111-111111111111'$$,
  '42501', null, 'owners cannot set an unchecked name');
reset role;
update public.profiles set public_name = 'A' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated;
select lives_ok($$update public.profiles set display_name = 'unchecked' where id = '11111111-1111-1111-1111-111111111111'$$,
  'owners can still edit their private profile');
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select results_eq('select display_name from public.recipe_authors', array['A'],
                  'another user sees the name of an author in the feed');
select columns_are('public', 'recipe_authors', array['id', 'display_name'],
                   'the view exposes no other profile data');
select throws_ok($$update public.recipe_authors set id = id$$,
  '42501', null, 'names cannot be changed through the view');
select throws_ok('delete from public.recipe_authors', '42501', null,
  'profiles cannot be deleted through the view');
select results_eq('select id from public.profiles',
                  array['22222222-2222-2222-2222-222222222222'::uuid], 'profiles stay private');
set local role anon;
select throws_ok('select * from public.recipe_authors', '42501', null,
  'signed-out visitors cannot read names');
reset role;
update public.recipes set hidden_at = now() where id = 'aaaaaaaa-0000-0000-0000-000000000003';
set local role authenticated;
select is((select count(*) from public.recipe_authors)::int, 0,
          'a hidden recipe does not expose its author');
select pg_temp.act_as('11111111-1111-1111-1111-111111111111');
select lives_ok($$update public.profiles set public_name = null where id = '11111111-1111-1111-1111-111111111111'$$,
  'owners can remove their name');
select throws_ok($$insert into public.profiles (id, public_name) values ('11111111-1111-1111-1111-111111111111', 'x')$$,
  '42501', null, 'a name cannot be slipped in with a new profile');

-- Edits and photos go through the edit-recipe function.
select throws_ok($$update public.recipes set title = 'x' where title = 'tagged'$$,
  '42501', null, 'text cannot change after saving');
select throws_ok($$update public.recipes set image_url = 'x' where title = 'tagged'$$,
  '42501', null, 'clients cannot set a photo');
select throws_ok($$update public.recipes set revision = 0 where title = 'tagged'$$,
  '42501', null, 'clients cannot reset the revision');

reset role;
update public.recipes set is_public = true where title = 'tagged';
select is((select revision from public.recipes where title = 'tagged'), 0, 'sharing keeps the revision');
update public.recipes set ingredients = '["rice"]' where title = 'tagged';
update public.recipes set image_url = 'x' where title = 'tagged';
select is((select revision from public.recipes where title = 'tagged'), 2, 'edits and photos bump the revision');

-- Photos: users can see and remove their own folder, and cannot write any file.
select results_eq(
  $$select public, file_size_limit::int, allowed_mime_types from storage.buckets where id = 'recipe-images'$$,
  $$values (true, 512000, array['image/jpeg'])$$, 'the photo bucket takes small JPEGs only');
select results_eq(
  $$select cmd::text from pg_policies where schemaname = 'storage' and tablename = 'objects' order by cmd$$,
  array['DELETE', 'SELECT'], 'no policy lets clients upload or replace files');
insert into storage.objects (bucket_id, name) values
  ('recipe-images', '11111111-1111-1111-1111-111111111111/a.jpg'),
  ('recipe-images', '22222222-2222-2222-2222-222222222222/b.jpg');
set local role authenticated;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222');
select results_eq($$select name from storage.objects where bucket_id = 'recipe-images'$$,
  array['22222222-2222-2222-2222-222222222222/b.jpg'], 'users see only their own photos');
select throws_ok($$insert into storage.objects (bucket_id, name)
  values ('recipe-images', '22222222-2222-2222-2222-222222222222/c.jpg')$$,
  '42501', null, 'users cannot upload');
select is(
  (select qual from pg_policies where schemaname = 'storage' and tablename = 'objects' and cmd = 'DELETE'),
  (select qual from pg_policies where schemaname = 'storage' and tablename = 'objects' and cmd = 'SELECT'),
  'deleting is limited the same way as reading');
reset role;
select is((select count(*) from storage.objects where bucket_id = 'recipe-images')::int, 2,
          'both photos are still there');

select * from finish();
rollback;
