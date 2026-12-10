-- HomeTutorsWorld phase 5: requests, tutors, tuitions, billing, service charge rates, staff.
-- Run once in Supabase: SQL Editor > New query > paste all > Run.
-- Everything here is admin-only, except that anyone may SUBMIT a tutor request.

-- ── Email on profiles (admins need it in lists; auth.users is not readable) ────
alter table public.profiles add column if not exists email text;
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;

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
  insert into public.profiles (id, role, full_name, email)
  values (
    new.id,
    case when requested in ('parent', 'teacher') then requested::public.user_role else 'pending' end,
    nullif(display_name, ''),
    new.email
  );
  return new;
end;
$$;

-- ── Staff: admins change roles only through this function ──────────────────────
create or replace function public.set_user_role(target uuid, new_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed';
  end if;
  if new_role <> 'admin' and target = (select auth.uid()) then
    raise exception 'you cannot remove your own admin role';
  end if;
  update public.profiles set role = new_role where id = target;
end;
$$;

revoke execute on function public.set_user_role(uuid, public.user_role) from public, anon;
grant execute on function public.set_user_role(uuid, public.user_role) to authenticated;

-- ── Tutor admin details (verification, ₹300 fee, failed assignments) ──────────
create table public.tutor_details (
  tutor_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'verified', 'blocked', 'cancelled')),
  registration_paid_on date,
  failed_assignments int not null default 0 check (failed_assignments between 0 and 100),
  admin_notes text check (char_length(admin_notes) <= 2000),
  updated_at timestamptz not null default now()
);

-- ── Tutor requests (leads) ─────────────────────────────────────────────────────
create type public.request_status as enum (
  'new', 'contacted', 'tutor_assigned', 'demo_scheduled', 'confirmed', 'closed', 'cancelled'
);

create table public.tutor_requests (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  parent_name text not null check (char_length(parent_name) between 2 and 80),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  need text not null check (char_length(need) between 2 and 160),
  area text not null check (char_length(area) between 2 and 120),
  parent_id uuid references public.profiles (id) on delete set null,
  status public.request_status not null default 'new',
  assigned_tutor_id uuid references public.profiles (id) on delete set null,
  monthly_fee int check (monthly_fee between 0 and 1000000),
  admin_notes text check (char_length(admin_notes) <= 2000),
  updated_at timestamptz not null default now()
);

-- ── Tuitions ───────────────────────────────────────────────────────────────────
create type public.tuition_type as enum ('home_long', 'home_short', 'online_one', 'online_group', 'homework');

create table public.tuitions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  request_id bigint references public.tutor_requests (id) on delete set null,
  tutor_id uuid not null references public.profiles (id),
  parent_id uuid references public.profiles (id) on delete set null,
  student_label text not null check (char_length(student_label) between 2 and 120),
  type public.tuition_type not null,
  -- monthly fee; for a short-term course, the total course fee
  monthly_fee int not null check (monthly_fee between 1 and 1000000),
  start_date date not null default current_date,
  status text not null default 'active' check (status in ('active', 'paused', 'ended'))
);

-- ── Service charge rates (from the Tutor T&C; editable by admin) ──────────────
create table public.service_charge_rules (
  type public.tuition_type primary key,
  first_month_pct numeric(5, 2) check (first_month_pct between 0 and 100),
  later_month_pct numeric(5, 2) check (later_month_pct between 0 and 100),
  updated_at timestamptz not null default now()
);

insert into public.service_charge_rules (type, first_month_pct, later_month_pct) values
  ('home_long', 40, 8),
  ('home_short', 25, null),  -- 25% of the total; a short course is billed once
  ('online_one', 50, 15),
  ('online_group', null, null),  -- not decided yet
  ('homework', null, null);      -- not decided yet

-- ── Billing: one row per tuition per month ─────────────────────────────────────
create table public.billing_entries (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  tuition_id bigint not null references public.tuitions (id) on delete cascade,
  month_number int not null check (month_number between 1 and 600),
  period_label text not null check (char_length(period_label) between 3 and 40),
  fee int not null check (fee between 1 and 1000000),
  service_pct numeric(5, 2) not null check (service_pct between 0 and 100),
  service_charge int not null check (service_charge >= 0),
  fine int not null default 0 check (fine >= 0),
  tutor_payout int not null check (tutor_payout >= 0),
  parent_paid_on date,
  tutor_paid_on date,
  unique (tuition_id, month_number),
  check (tutor_payout = fee - service_charge - fine)
);

-- ── Row-level security: admins only (plus public request submission) ──────────
alter table public.tutor_details enable row level security;
alter table public.tutor_requests enable row level security;
alter table public.tuitions enable row level security;
alter table public.service_charge_rules enable row level security;
alter table public.billing_entries enable row level security;

create policy "Admins manage tutor details" on public.tutor_details
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage requests" on public.tutor_requests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage tuitions" on public.tuitions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage rates" on public.service_charge_rules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage billing" on public.billing_entries
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Anyone (signed in or not) may submit a request, but only the contact fields;
-- status, tutor, fee and notes keep their defaults. Submitters can't read requests back.
create policy "Anyone can submit a tutor request" on public.tutor_requests
  for insert to anon, authenticated
  with check (status = 'new' and assigned_tutor_id is null and monthly_fee is null and admin_notes is null
              and (parent_id is null or parent_id = (select auth.uid())));

revoke all on public.tutor_details, public.tutor_requests, public.tuitions,
  public.service_charge_rules, public.billing_entries from anon;
grant insert (parent_name, phone, need, area) on public.tutor_requests to anon;
grant insert (parent_name, phone, need, area, parent_id) on public.tutor_requests to authenticated;
grant select, insert, update, delete on public.tutor_details, public.tuitions, public.billing_entries to authenticated;
grant select, update, delete on public.tutor_requests to authenticated;
grant select, update on public.service_charge_rules to authenticated;
-- Note: no grant on profiles.role. Roles change only through set_user_role (admin-checked).
