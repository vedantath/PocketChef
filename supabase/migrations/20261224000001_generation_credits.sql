-- Daily generation quota, enforced by the generate-recipe Edge Function.

create table public.generation_credits (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count integer not null default 0,
  primary key (user_id, day)
);

create index generation_credits_day_idx on public.generation_credits (day);

-- No policies: clients cannot read or write this table.
alter table public.generation_credits enable row level security;
revoke all on public.generation_credits from anon, authenticated;

-- Returns 'ok', 'user_limit' or 'global_limit', and counts the attempt when 'ok'.
create function public.consume_generation_credit(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_limit constant integer := 20;
  global_limit constant integer := 200;
  today date := (now() at time zone 'utc')::date;
  used integer;
begin
  -- Serialize callers so that concurrent requests cannot overshoot either limit.
  perform pg_advisory_xact_lock(hashtext('public.consume_generation_credit'));

  select c.count into used
  from public.generation_credits c
  where c.user_id = p_user_id and c.day = today;

  if coalesce(used, 0) >= user_limit then
    return 'user_limit';
  end if;

  select coalesce(sum(c.count), 0) into used
  from public.generation_credits c
  where c.day = today;

  if used >= global_limit then
    return 'global_limit';
  end if;

  insert into public.generation_credits as c (user_id, day, count)
  values (p_user_id, today, 1)
  on conflict (user_id, day) do update set count = c.count + 1;

  return 'ok';
end;
$$;

revoke execute on function public.consume_generation_credit(uuid) from public, anon, authenticated;
grant execute on function public.consume_generation_credit(uuid) to service_role;
