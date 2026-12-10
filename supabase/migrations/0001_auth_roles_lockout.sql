-- HomeTutorsWorld phase 4: profiles + roles, row-level security, login lockout.
-- Run once in Supabase: Dashboard > SQL Editor > paste > Run.
-- Passwords are never stored here: Supabase Auth keeps only bcrypt hashes in auth.users.

-- ── Roles and profiles ────────────────────────────────────────────────────────
create type public.user_role as enum ('pending', 'parent', 'teacher', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'pending',
  full_name text check (char_length(full_name) between 2 and 80),
  phone text check (phone ~ '^[6-9][0-9]{9}$'),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- security definer so the policy below can check the caller's role without recursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create policy "Users read their own profile; admins read all"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

create policy "Users update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Nobody can change their own role: only name and phone are writable.
revoke all on public.profiles from anon;
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- Every new auth user gets a profile. Sign-up may ask for parent or teacher only;
-- anything else (including 'admin') becomes 'pending'. Admins are set by hand (see SETUP.md).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text := new.raw_user_meta_data ->> 'role';
  display_name text := left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 80);
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    case when requested in ('parent', 'teacher') then requested::public.user_role else 'pending' end,
    nullif(display_name, '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Google sign-ups start as 'pending' and pick parent or teacher once.
create or replace function public.choose_role(new_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new_role not in ('parent', 'teacher') then
    raise exception 'invalid role';
  end if;
  update public.profiles set role = new_role
  where id = (select auth.uid()) and role = 'pending';
end;
$$;

revoke execute on function public.choose_role(public.user_role) from public, anon;
grant execute on function public.choose_role(public.user_role) to authenticated;

-- ── Login lockout: 5 wrong passwords → locked for 12 hours ────────────────────
create table public.login_attempts (
  email text primary key,
  failures int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

-- RLS on with no policies, and no grants: the table is reachable only through the functions below.
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;

create or replace function public.login_locked(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select locked_until > now() from public.login_attempts where email = lower(trim(p_email))),
    false
  );
$$;

-- Returns true when this failure locks the account.
create or replace function public.record_login_failure(p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  e text := lower(trim(p_email));
  f int;
begin
  insert into public.login_attempts as a (email, failures, updated_at)
  values (e, 1, now())
  on conflict (email) do update set
    -- a finished lock, or a quiet 12 hours, starts the count again
    failures = case
      when a.locked_until is not null and a.locked_until <= now() then 1
      when a.locked_until is null and a.updated_at < now() - interval '12 hours' then 1
      else a.failures + 1
    end,
    locked_until = case when a.locked_until > now() then a.locked_until else null end,
    updated_at = now()
  returning failures into f;

  if f >= 5 then
    update public.login_attempts
    set locked_until = now() + interval '12 hours'
    where email = e and (locked_until is null or locked_until <= now());
    return true;
  end if;
  return false;
end;
$$;

-- Called right after a successful login, for the signed-in user's own email only.
create or replace function public.clear_login_failures()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.login_attempts where email = lower((select auth.jwt() ->> 'email'));
$$;

revoke execute on function public.login_locked(text) from public;
revoke execute on function public.record_login_failure(text) from public;
revoke execute on function public.clear_login_failures() from public, anon;
grant execute on function public.login_locked(text) to anon, authenticated;
grant execute on function public.record_login_failure(text) to anon, authenticated;
grant execute on function public.clear_login_failures() to authenticated;
