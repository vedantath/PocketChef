-- Also limit generations per network, so one person with several accounts
-- cannot use up the global quota.

-- Holds today's rows only; older ones are deleted as new requests arrive.
create table public.ip_generation_credits (
  network inet not null,
  day date not null,
  count integer not null default 0,
  primary key (network, day)
);

-- No policies: clients cannot read or write this table.
alter table public.ip_generation_credits enable row level security;
revoke all on public.ip_generation_credits from anon, authenticated;

drop function public.consume_generation_credit(uuid);

-- Returns 'ok', 'user_limit', 'ip_limit' or 'global_limit', and counts the attempt when 'ok'.
-- p_ip defaults to null so the previously deployed function keeps working during a deploy.
create function public.consume_generation_credit(p_user_id uuid, p_ip text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_limit constant integer := 20;
  ip_limit constant integer := 40;
  global_limit constant integer := 200;
  today date := (now() at time zone 'utc')::date;
  caller inet;
  used integer;
begin
  -- A missing or malformed address skips the network limit; the others still apply.
  begin
    caller := p_ip::inet;
    -- One IPv6 user usually controls a whole /64.
    caller := network(set_masklen(caller, case family(caller) when 4 then 32 else 64 end));
  exception when invalid_text_representation then
    caller := null;
  end;

  -- Serialize callers so that concurrent requests cannot overshoot any limit.
  perform pg_advisory_xact_lock(hashtext('public.consume_generation_credit'));

  select c.count into used
  from public.generation_credits c
  where c.user_id = p_user_id and c.day = today;

  if coalesce(used, 0) >= user_limit then
    return 'user_limit';
  end if;

  select i.count into used
  from public.ip_generation_credits i
  where i.network = caller and i.day = today;

  if found and used >= ip_limit then
    return 'ip_limit';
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

  delete from public.ip_generation_credits i where i.day < today;

  if caller is not null then
    insert into public.ip_generation_credits as i (network, day, count)
    values (caller, today, 1)
    on conflict (network, day) do update set count = i.count + 1;
  end if;

  return 'ok';
end;
$$;

revoke execute on function public.consume_generation_credit(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_generation_credit(uuid, text) to service_role;
