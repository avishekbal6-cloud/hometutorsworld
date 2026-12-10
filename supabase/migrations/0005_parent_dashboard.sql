-- HomeTutorsWorld phase 7: parent dashboard (requests, demo feedback, tuitions, fees, support).
-- Run once in Supabase: SQL Editor > New query > paste all > Run.

-- ── Richer requests from signed-in parents ─────────────────────────────────────
alter table public.tutor_requests
  add column if not exists mode text check (mode in ('home', 'online')),
  add column if not exists term text check (term in ('long', 'short')),
  add column if not exists timings text check (char_length(timings) <= 120);

grant insert (mode, term, timings) on public.tutor_requests to anon, authenticated;

-- ── Demo class feedback: parents write it, only admins read it ────────────────
create table public.demo_feedback (
  request_id bigint primary key references public.tutor_requests (id) on delete cascade,
  parent_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comments text check (char_length(comments) <= 1000),
  continue_with_tutor boolean not null,
  created_at timestamptz not null default now()
);

alter table public.demo_feedback enable row level security;
create policy "Parents give feedback on their own requests" on public.demo_feedback
  for insert to authenticated
  with check (parent_id = (select auth.uid())
              and exists (select 1 from public.tutor_requests r
                          where r.id = request_id and r.parent_id = (select auth.uid()) and r.assigned_tutor_id is not null));
create policy "Admins read feedback" on public.demo_feedback
  for select to authenticated using (public.is_admin());

revoke all on public.demo_feedback from anon;
grant insert (request_id, rating, comments, continue_with_tutor) on public.demo_feedback to authenticated;
grant select on public.demo_feedback to authenticated;

-- What a parent may see of their own requests: no admin notes, no tutor contact details.
create or replace function public.my_requests()
returns table (id bigint, created_at timestamptz, need text, area text, mode text, term text, timings text,
  status public.request_status, monthly_fee int, tutor_name text, tutor_qualification text,
  tutor_experience int, tutor_verified boolean, feedback_given boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.created_at, r.need, r.area, r.mode, r.term, r.timings, r.status, r.monthly_fee,
         p.full_name, tp.qualification, tp.experience_years, coalesce(d.status = 'verified', false),
         exists (select 1 from public.demo_feedback f where f.request_id = r.id)
  from public.tutor_requests r
  left join public.profiles p on p.id = r.assigned_tutor_id
  left join public.tutor_profiles tp on tp.tutor_id = r.assigned_tutor_id
  left join public.tutor_details d on d.tutor_id = r.assigned_tutor_id
  where r.parent_id = (select auth.uid())
  order by r.created_at desc;
$$;

-- ── Tuitions and fees: parents read their own, without the tutor's payout ─────
create policy "Parents read their own tuitions" on public.tuitions
  for select to authenticated using (parent_id = (select auth.uid()));

create or replace function public.my_fees()
returns table (id bigint, tuition_id bigint, student_label text, period_label text, month_number int,
  fee int, parent_paid_on date, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.tuition_id, t.student_label, b.period_label, b.month_number, b.fee, b.parent_paid_on, b.created_at
  from public.billing_entries b
  join public.tuitions t on t.id = b.tuition_id
  where t.parent_id = (select auth.uid())
  order by b.created_at desc;
$$;

-- ── Support: replacement requests and complaints ──────────────────────────────
create table public.support_tickets (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  parent_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  tuition_id bigint references public.tuitions (id) on delete set null,
  kind text not null check (kind in ('replacement', 'complaint', 'other')),
  message text not null check (char_length(message) between 5 and 1000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_at timestamptz
);

alter table public.support_tickets enable row level security;
create policy "Parents raise tickets about their own tuitions" on public.support_tickets
  for insert to authenticated
  with check (parent_id = (select auth.uid()) and status = 'open'
              and (tuition_id is null or exists (select 1 from public.tuitions t
                                                 where t.id = tuition_id and t.parent_id = (select auth.uid()))));
create policy "Parents read their own tickets" on public.support_tickets
  for select to authenticated using (parent_id = (select auth.uid()));
create policy "Admins manage tickets" on public.support_tickets
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on public.support_tickets from anon;
grant select, update on public.support_tickets to authenticated;
grant insert (tuition_id, kind, message) on public.support_tickets to authenticated;

revoke execute on function public.my_requests(), public.my_fees() from public, anon;
grant execute on function public.my_requests(), public.my_fees() to authenticated;
