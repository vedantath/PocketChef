-- Gives back an attempt when the request to OpenAI itself failed.
create function public.refund_generation_credit(p_user_id uuid, p_ip text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
  caller inet;
begin
  -- Same address grouping as consume_generation_credit.
  begin
    caller := p_ip::inet;
    caller := network(set_masklen(caller, case family(caller) when 4 then 32 else 64 end));
  exception when invalid_text_representation then
    caller := null;
  end;

  perform pg_advisory_xact_lock(hashtext('public.consume_generation_credit'));

  update public.generation_credits c
  set count = c.count - 1
  where c.user_id = p_user_id and c.day = today and c.count > 0;

  -- Only undo the network's count if this user had something to give back.
  if found then
    update public.ip_generation_credits i
    set count = i.count - 1
    where i.network = caller and i.day = today and i.count > 0;
  end if;
end;
$$;

revoke execute on function public.refund_generation_credit(uuid, text) from public, anon, authenticated;
grant execute on function public.refund_generation_credit(uuid, text) to service_role;
