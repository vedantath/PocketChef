-- Sharing goes through the publish-recipe Edge Function, which checks the recipe first.
-- Clients may still make their own recipes private directly.
create function public.require_publish_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Runs as the caller, so current_user is the API role rather than the function owner.
  if new.is_public and not old.is_public and current_user in ('anon', 'authenticated') then
    raise exception 'Update the app to share recipes.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger recipes_require_publish_check
  before update on public.recipes
  for each row execute function public.require_publish_check();

-- A daily cap on publish attempts, so one user cannot use up the moderation rate limit.
alter table public.generation_credits add column publish_count integer not null default 0;

create function public.consume_publish_credit(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  publish_limit constant integer := 50;
  used integer;
begin
  -- The update only happens below the limit, so concurrent calls cannot overshoot it.
  insert into public.generation_credits as c (user_id, day, publish_count)
  values (p_user_id, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set publish_count = c.publish_count + 1
    where c.publish_count < publish_limit
  returning c.publish_count into used;

  return used is not null;
end;
$$;

revoke execute on function public.consume_publish_credit(uuid) from public, anon, authenticated;
grant execute on function public.consume_publish_credit(uuid) to service_role;
