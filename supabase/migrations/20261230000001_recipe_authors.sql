-- The feed shows who shared each recipe. Other users see only public_name, which the
-- set-display-name Edge Function sets after checking it. It starts empty for everyone, so no
-- name entered before this is shown until its owner saves it again.
alter table public.profiles add column public_name text
  constraint profiles_public_name_length check (char_length(public_name) between 1 and 50);

-- Owners can write their own profile, so keep them from setting an unchecked name.
-- Removing it directly is fine.
create function public.require_name_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Runs as the caller, so current_user is the API role rather than the function owner.
  if new.public_name is not null and current_user in ('anon', 'authenticated')
     and (tg_op = 'INSERT' or new.public_name is distinct from old.public_name) then
    raise exception 'Names are checked before they are shown.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_require_name_check
  before insert or update on public.profiles
  for each row execute function public.require_name_check();

-- profiles stays readable by its owner only. This view is not security_invoker: it has to read
-- other users' profiles past row level security, so what it selects is all they can see.
create view public.recipe_authors with (security_barrier) as
  select p.id, p.public_name as display_name
  from public.profiles p
  where p.public_name is not null
    and exists (
      select 1 from public.recipes r
      where r.user_id = p.id and r.is_public and r.hidden_at is null
    );

-- A view this simple is writable and would write past row level security, so read only.
revoke all on public.recipe_authors from anon, authenticated;
grant select on public.recipe_authors to authenticated;
