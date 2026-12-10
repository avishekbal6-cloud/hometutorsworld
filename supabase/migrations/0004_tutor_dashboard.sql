-- HomeTutorsWorld phase 6: tutor profile, documents, terms, offered tuitions, leave notice, earnings.
-- Run once in Supabase: SQL Editor > New query > paste all > Run.

-- ── Tutor profile (the tutor edits it; admins read it) ─────────────────────────
create table public.tutor_profiles (
  tutor_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  gender text check (gender in ('female', 'male', 'other')),
  qualification text check (char_length(qualification) <= 200),
  experience_years int check (experience_years between 0 and 60),
  subjects text check (char_length(subjects) <= 300),
  classes text check (char_length(classes) <= 200),
  areas text check (char_length(areas) <= 300),
  teaches_home boolean not null default true,
  teaches_online boolean not null default false,
  availability text check (char_length(availability) <= 200),
  expected_fee int check (expected_fee between 0 and 1000000),
  reference_name text check (char_length(reference_name) <= 80),
  reference_phone text check (reference_phone ~ '^[6-9][0-9]{9}$'),
  upi_id text check (upi_id ~ '^[A-Za-z0-9._-]{2,256}@[A-Za-z]{2,64}$'),
  bank_account_name text check (char_length(bank_account_name) <= 100),
  bank_account_number text check (bank_account_number ~ '^[0-9]{9,18}$'),
  bank_ifsc text check (bank_ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  terms_accepted_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.tutor_profiles enable row level security;

create policy "Tutors manage their own profile" on public.tutor_profiles
  for all to authenticated
  using (tutor_id = (select auth.uid()))
  with check (tutor_id = (select auth.uid()));
create policy "Admins read tutor profiles" on public.tutor_profiles
  for select to authenticated using (public.is_admin());

revoke all on public.tutor_profiles from anon;
grant select on public.tutor_profiles to authenticated;
-- terms_accepted_at is not in these lists: only accept_tutor_terms() sets it.
grant insert (tutor_id, gender, qualification, experience_years, subjects, classes, areas, teaches_home, teaches_online,
  availability, expected_fee, reference_name, reference_phone, upi_id, bank_account_name, bank_account_number, bank_ifsc, updated_at)
  on public.tutor_profiles to authenticated;
grant update (gender, qualification, experience_years, subjects, classes, areas, teaches_home, teaches_online,
  availability, expected_fee, reference_name, reference_phone, upi_id, bank_account_name, bank_account_number, bank_ifsc, updated_at)
  on public.tutor_profiles to authenticated;

create or replace function public.accept_tutor_terms()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'teacher') then
    raise exception 'not allowed';
  end if;
  insert into public.tutor_profiles (tutor_id, terms_accepted_at) values ((select auth.uid()), now())
  on conflict (tutor_id) do update set terms_accepted_at = now()
  where public.tutor_profiles.terms_accepted_at is null;
end;
$$;

-- What a tutor may see of their admin record (not the admin notes).
create or replace function public.my_tutor_status()
returns table (status text, registration_paid_on date, failed_assignments int)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(d.status, 'pending'), d.registration_paid_on, coalesce(d.failed_assignments, 0)
  from (select 1) one
  left join public.tutor_details d on d.tutor_id = (select auth.uid());
$$;

-- ── Offered tuitions: tutors accept or decline what admin assigns ──────────────
alter table public.tutor_requests
  add column if not exists assigned_at timestamptz,
  add column if not exists tutor_response text check (tutor_response in ('accepted', 'declined')),
  add column if not exists tutor_responded_at timestamptz;

create or replace function public.track_assignment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- a new tutor assigned: start the 24-hour demo clock and clear the old answer
  if new.assigned_tutor_id is not null and new.assigned_tutor_id is distinct from old.assigned_tutor_id then
    new.assigned_at := now();
    new.tutor_response := null;
    new.tutor_responded_at := null;
  end if;
  return new;
end;
$$;

create trigger tutor_requests_track_assignment
  before update on public.tutor_requests
  for each row execute function public.track_assignment();

-- The parent's phone number is shown only after the tutor accepts.
create or replace function public.my_assigned_requests()
returns table (id bigint, need text, area text, parent_name text, phone text, status public.request_status,
  monthly_fee int, assigned_at timestamptz, tutor_response text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.need, r.area, r.parent_name,
         case when r.tutor_response = 'accepted' then r.phone end,
         r.status, r.monthly_fee, r.assigned_at, r.tutor_response
  from public.tutor_requests r
  where r.assigned_tutor_id = (select auth.uid()) and r.status not in ('closed', 'cancelled')
  order by r.assigned_at desc nulls last;
$$;

create or replace function public.respond_to_request(p_id bigint, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  who text := (select coalesce(full_name, email) from public.profiles where id = (select auth.uid()));
begin
  if p_accept then
    update public.tutor_requests
    set tutor_response = 'accepted', tutor_responded_at = now(), updated_at = now()
    where id = p_id and assigned_tutor_id = (select auth.uid()) and tutor_response is null;
  else
    -- declining hands the request back to admin, with a note of who declined
    update public.tutor_requests
    set tutor_response = 'declined', tutor_responded_at = now(), assigned_tutor_id = null,
        status = 'contacted', updated_at = now(),
        admin_notes = left(concat_ws(E'\n', admin_notes, 'Declined by ' || who || ' on ' || to_char(now() at time zone 'Asia/Kolkata', 'DD Mon YYYY')), 2000)
    where id = p_id and assigned_tutor_id = (select auth.uid()) and tutor_response is null;
  end if;
end;
$$;

-- ── Tuitions and earnings: tutors read their own ───────────────────────────────
alter table public.tuitions
  add column if not exists leave_notice_on date,
  add column if not exists leave_last_day date;

create policy "Tutors read their own tuitions" on public.tuitions
  for select to authenticated using (tutor_id = (select auth.uid()));

create policy "Tutors read their own billing" on public.billing_entries
  for select to authenticated
  using (exists (select 1 from public.tuitions t where t.id = tuition_id and t.tutor_id = (select auth.uid())));

-- T&C 22–23: 5 days' notice before leaving; shorter notice may cost a 40% fine (admin decides).
create or replace function public.request_leave(p_tuition bigint, p_last_day date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_last_day < current_date or p_last_day > current_date + 90 then
    raise exception 'invalid date';
  end if;
  update public.tuitions
  set leave_notice_on = current_date, leave_last_day = p_last_day
  where id = p_tuition and tutor_id = (select auth.uid()) and status = 'active' and leave_notice_on is null;
end;
$$;

revoke execute on function public.accept_tutor_terms(), public.my_tutor_status(), public.my_assigned_requests(),
  public.respond_to_request(bigint, boolean), public.request_leave(bigint, date) from public, anon;
grant execute on function public.accept_tutor_terms(), public.my_tutor_status(), public.my_assigned_requests(),
  public.respond_to_request(bigint, boolean), public.request_leave(bigint, date) to authenticated;

-- ── Documents: private storage, one folder per tutor ───────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tutor-docs', 'tutor-docs', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Tutors upload to their own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'tutor-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Tutors read their own documents" on storage.objects
  for select to authenticated
  using (bucket_id = 'tutor-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Tutors delete their own documents" on storage.objects
  for delete to authenticated
  using (bucket_id = 'tutor-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Admins read all tutor documents" on storage.objects
  for select to authenticated
  using (bucket_id = 'tutor-docs' and public.is_admin());
