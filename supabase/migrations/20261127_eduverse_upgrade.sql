-- =====================================================================
-- EDUVERSE EXCELLENCE · UPGRADE MIGRATION (27 November 2026)
--
-- ADDITIVE. No table is dropped and no row is deleted.
-- It DOES change: access policies (tighter), a few functions, and the
-- three small data fixes listed in section 10. Safe to run more than once.
--
-- BEFORE RUNNING: back up the database (see HANDOVER.md).
-- DO NOT run supabase_setup.sql on a live database: it drops every table.
--
-- Requires the existing schema (supabase_setup.sql was already applied
-- at some time). Everything runs in one transaction: if any step fails,
-- nothing changes.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 0. PRE-CHECK: this upgrades an existing Eduverse database
-- ---------------------------------------------------------------------
do $$
declare t text; missing text := '';
begin
  foreach t in array array['admin_users','profiles','settings','site_content','courses','addons','offers',
    'teachers','notices','routine','course_subjects','learning_items','testimonials','orientation_registrations',
    'student_assignments','monthly_bills','bill_payments','support_requests','student_problems','addon_requests',
    'exam_events','exam_registrations','password_requests','audit_log']
  loop
    if to_regclass('public.' || t) is null then missing := missing || ' ' || t; end if;
  end loop;
  if missing <> '' then
    raise exception 'STOPPED: these tables are missing:%. Nothing was changed.', missing;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. ADMIN CHECK: remove the hard-coded e-mail address
-- ---------------------------------------------------------------------
-- Keep the current owner as admin, but by account id. Only a CONFIRMED
-- account is trusted.
insert into public.admin_users (user_id, email)
select u.id, lower(u.email) from auth.users u
where lower(u.email) = 'hnayeem005@gmail.com' and u.email_confirmed_at is not null
on conflict do nothing;

do $$
begin
  if not exists (select 1 from public.admin_users)
     and not exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'STOPPED: no admin account found, you would be locked out. First create the admin in Supabase Authentication, then run:  insert into public.admin_users(user_id,email) select id, lower(email) from auth.users where email = ''YOUR_ADMIN_EMAIL'';';
  end if;
end $$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
      or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. NEW TABLES
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists student_code text;
create unique index if not exists profiles_student_code_key on public.profiles (student_code);
create sequence if not exists public.student_code_seq;
create sequence if not exists public.application_number_seq;

create table if not exists public.enrollment_applications (
  id uuid primary key default gen_random_uuid(),
  application_number text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('orientation', 'class')),
  category_key text,
  offering text,
  student_name text not null,
  student_phone text not null,
  guardian_name text not null,
  guardian_phone text not null,
  email text not null,
  school text not null,
  class_label text not null,
  area text not null,
  heard_from text not null,
  heard_other text,
  payment_required boolean not null default false,
  status text not null default 'submitted'
    check (status in ('submitted','payment_pending','under_review','needs_info','approved','rejected')),
  admin_message text,                       -- visible to the applicant
  assigned_class text,
  assigned_course_slug text,
  assigned_subjects text[] not null default '{}',
  shift text,
  next_classes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists enrollment_applications_user_idx on public.enrollment_applications (user_id, created_at desc);
create index if not exists enrollment_applications_status_idx on public.enrollment_applications (status, created_at desc);

create table if not exists public.enrollment_payments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.enrollment_applications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  method text not null check (method in ('bKash','Nagad','Rocket')),
  sender_number text not null,
  transaction_id text not null,
  amount numeric(10,2) check (amount is null or amount >= 0),
  receipt_path text,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
-- One transaction ID can only be live once. A rejected one may be re-sent.
create unique index if not exists enrollment_payments_trx_key
  on public.enrollment_payments (upper(transaction_id)) where status <> 'rejected';
create index if not exists enrollment_payments_app_idx on public.enrollment_payments (application_id);

-- Staff-only notes. Kept apart because row security cannot hide one column.
create table if not exists public.internal_notes (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('application','payment')),
  entity_id uuid not null,
  note text not null,
  author uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- History of every status change. Written only by triggers.
create table if not exists public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.enrollment_applications(id) on delete cascade,
  event text not null,
  from_value text,
  to_value text,
  actor uuid,
  created_at timestamptz not null default now()
);
create index if not exists application_events_app_idx on public.application_events (application_id, created_at);

-- Venue and map details. 'applicant' = after submitting; 'enrolled' = after approval.
create table if not exists public.centre_info (
  key text primary key,
  audience text not null check (audience in ('applicant','enrolled')),
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.student_assignments
  add column if not exists application_id uuid references public.enrollment_applications(id) on delete set null;

alter table public.testimonials add column if not exists user_id uuid references auth.users(id) on delete set null;

-- ---------------------------------------------------------------------
-- 3. HELPER FUNCTIONS
-- ---------------------------------------------------------------------
create or replace function public.is_enrolled()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.student_assignments a where a.user_id = (select auth.uid()))
      or exists (select 1 from public.enrollment_applications e
                 where e.user_id = (select auth.uid()) and e.kind = 'class' and e.status = 'approved');
$$;

create or replace function public.has_course(p_slug text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.student_assignments a
                 where a.user_id = (select auth.uid()) and a.course_slug = p_slug);
$$;

create or replace function public.has_application()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrollment_applications e where e.user_id = (select auth.uid()));
$$;

create or replace function public.testimonials_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select (s.value ->> 'testimonials') = 'true' from public.settings s where s.key = 'visibility'), false);
$$;

create or replace function public.normalize_bd_phone(p text)
returns text language sql immutable set search_path = '' as $$
  select case when regexp_replace(coalesce(p,''), '[\s()-]', '', 'g') ~ '^(\+?88)?01[3-9][0-9]{8}$'
              then right(regexp_replace(p, '[\s()-]', '', 'g'), 11) end;
$$;

revoke all on function public.is_enrolled() from public;
revoke all on function public.has_course(text) from public;
revoke all on function public.has_application() from public;
revoke all on function public.testimonials_enabled() from public;
grant execute on function public.is_enrolled(), public.has_course(text), public.has_application(), public.testimonials_enabled() to anon, authenticated;

-- A newly registered student creates only their own 'student' profile.
create or replace function public.ensure_profile(p_full_name text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_phone text;
  v_email text;
  v_base text;
  v_row public.profiles%rowtype;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  select * into v_row from public.profiles where id = v_uid;
  if found then return to_jsonb(v_row); end if;
  select u.phone, u.email into v_phone, v_email from auth.users u where u.id = v_uid;
  v_base := coalesce(
    case when coalesce(v_phone,'') <> '' then right(v_phone, 11) end,
    nullif(split_part(coalesce(v_email,''), '@', 1), ''),
    'student');
  if exists (select 1 from public.profiles where lower(username) = lower(v_base)) then
    v_base := v_base || '-' || substr(replace(v_uid::text,'-',''), 1, 6);
  end if;
  insert into public.profiles (id, username, full_name, role, must_change_password, phone)
  values (v_uid, v_base, nullif(left(trim(coalesce(p_full_name,'')), 120), ''), 'student', false,
          case when coalesce(v_phone,'') <> '' then right(v_phone, 11) end)
  returning * into v_row;
  return to_jsonb(v_row);
end $$;
revoke all on function public.ensure_profile(text) from public, anon;
grant execute on function public.ensure_profile(text) to authenticated;

-- ---------------------------------------------------------------------
-- 4. SUBMITTING APPLICATIONS AND PAYMENTS (the only way students write)
-- ---------------------------------------------------------------------
create or replace function public.add_enrollment_payment(p_app uuid, p_user uuid, p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_method text := trim(coalesce(p ->> 'method',''));
  v_sender text := public.normalize_bd_phone(p ->> 'sender_number');
  v_trx text := upper(trim(coalesce(p ->> 'transaction_id','')));
  v_amount numeric;
  v_receipt text := nullif(trim(coalesce(p ->> 'receipt_path','')), '');
  v_cfg jsonb := coalesce((select value from public.settings where key = 'enrollment'), '{}'::jsonb);
begin
  if v_method not in ('bKash','Nagad','Rocket')
     or coalesce(v_cfg -> 'methods' -> v_method ->> 'enabled','false') <> 'true' then
    raise exception 'invalid_payment_method';
  end if;
  if v_sender is null then raise exception 'invalid_sender_number'; end if;
  if v_trx !~ '^[A-Z0-9]{6,30}$' then raise exception 'invalid_transaction_id'; end if;
  begin
    v_amount := nullif(trim(coalesce(p ->> 'amount','')), '')::numeric;
  exception when others then raise exception 'invalid_amount';
  end;
  if v_amount is not null and (v_amount < 0 or v_amount > 1000000) then raise exception 'invalid_amount'; end if;
  if v_receipt is not null and v_receipt not like p_user::text || '/%' then raise exception 'invalid_receipt'; end if;
  if exists (select 1 from public.enrollment_payments where upper(transaction_id) = v_trx and status <> 'rejected') then
    raise exception 'duplicate_transaction';
  end if;
  insert into public.enrollment_payments (application_id, user_id, method, sender_number, transaction_id, amount, receipt_path)
  values (p_app, p_user, v_method, v_sender, v_trx, v_amount, v_receipt);
end $$;
revoke all on function public.add_enrollment_payment(uuid, uuid, jsonb) from public, anon, authenticated;

create or replace function public.submit_application(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_kind text := coalesce(p ->> 'kind','');
  v_cat text := nullif(left(trim(coalesce(p ->> 'category_key','')), 60), '');
  v_offering text := nullif(left(trim(coalesce(p ->> 'offering','')), 400), '');
  v_name text := left(trim(coalesce(p ->> 'student_name','')), 120);
  v_phone text := public.normalize_bd_phone(p ->> 'student_phone');
  v_gname text := left(trim(coalesce(p ->> 'guardian_name','')), 120);
  v_gphone text := public.normalize_bd_phone(p ->> 'guardian_phone');
  v_email text := lower(left(trim(coalesce(p ->> 'email','')), 200));
  v_school text := left(trim(coalesce(p ->> 'school','')), 200);
  v_class text := left(trim(coalesce(p ->> 'class_label','')), 60);
  v_area text := left(trim(coalesce(p ->> 'area','')), 160);
  v_heard text := trim(coalesce(p ->> 'heard_from',''));
  v_other text := nullif(left(trim(coalesce(p ->> 'heard_other','')), 300), '');
  v_pay jsonb := p -> 'payment';
  v_has_pay boolean;
  v_required boolean := false;
  v_cfg jsonb := coalesce((select value from public.settings where key = 'enrollment'), '{}'::jsonb);
  v_orient jsonb := coalesce((select value from public.settings where key = 'orientation'), '{}'::jsonb);
  v_old public.enrollment_applications%rowtype;
  v_row public.enrollment_applications%rowtype;
  v_status text;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if v_kind not in ('orientation','class') then raise exception 'invalid_field:kind'; end if;
  if length(v_name) < 2 then raise exception 'invalid_field:student_name'; end if;
  if v_phone is null then raise exception 'invalid_field:student_phone'; end if;
  if length(v_gname) < 2 then raise exception 'invalid_field:guardian_name'; end if;
  if v_gphone is null then raise exception 'invalid_field:guardian_phone'; end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'invalid_field:email'; end if;
  if length(v_school) < 2 then raise exception 'invalid_field:school'; end if;
  if v_class = '' then raise exception 'invalid_field:class_label'; end if;
  if length(v_area) < 2 then raise exception 'invalid_field:area'; end if;
  if v_heard not in ('Wall Paint','Poster','Leaflet','Banner','Friend','Others') then raise exception 'invalid_field:heard_from'; end if;
  if v_heard = 'Others' and v_other is null then raise exception 'invalid_field:heard_other'; end if;
  if v_heard <> 'Others' then v_other := null; end if;

  if v_kind = 'orientation' then
    if coalesce(v_orient ->> 'open','true') = 'false' then raise exception 'orientation_closed'; end if;
    v_cat := null; v_offering := coalesce(v_offering, 'Free orientation');
  else
    if v_cat is null then raise exception 'invalid_field:category_key'; end if;
    v_required := coalesce(v_cfg ->> 'require_payment','true') = 'true'
      and exists (select 1 from jsonb_each(coalesce(v_cfg -> 'methods','{}'::jsonb)) m where m.value ->> 'enabled' = 'true');
  end if;
  v_has_pay := v_required and v_pay is not null and coalesce(v_pay ->> 'transaction_id','') <> '';

  -- Serialise submissions per account so double taps cannot create duplicates.
  perform pg_advisory_xact_lock(hashtext(v_uid::text));

  select * into v_old from public.enrollment_applications
   where user_id = v_uid and kind = v_kind and coalesce(category_key,'') = coalesce(v_cat,'')
     and lower(student_name) = lower(v_name)
     and status in ('submitted','payment_pending','under_review','needs_info')
   order by created_at desc limit 1;

  if found and v_old.status <> 'needs_info' then raise exception 'duplicate_application'; end if;

  v_status := case when v_required and not v_has_pay
                    and not exists (select 1 from public.enrollment_payments where application_id = v_old.id and status in ('pending','verified'))
                   then 'payment_pending' else 'submitted' end;

  if v_old.id is not null then
    update public.enrollment_applications set
      offering = v_offering, student_phone = v_phone, guardian_name = v_gname, guardian_phone = v_gphone,
      email = v_email, school = v_school, class_label = v_class, area = v_area, heard_from = v_heard,
      heard_other = v_other, payment_required = v_required, status = v_status, updated_at = now()
    where id = v_old.id returning * into v_row;
  else
    if (select count(*) from public.enrollment_applications
         where user_id = v_uid and created_at > now() - interval '24 hours') >= 5 then
      raise exception 'too_many';
    end if;
    insert into public.enrollment_applications (
      application_number, user_id, kind, category_key, offering, student_name, student_phone, guardian_name,
      guardian_phone, email, school, class_label, area, heard_from, heard_other, payment_required, status)
    values (
      'APP-' || to_char(now(),'YY') || '-' || lpad(nextval('public.application_number_seq')::text, 5, '0'),
      v_uid, v_kind, v_cat, v_offering, v_name, v_phone, v_gname, v_gphone, v_email, v_school, v_class, v_area,
      v_heard, v_other, v_required, v_status)
    returning * into v_row;
  end if;

  if v_has_pay then
    if exists (select 1 from public.enrollment_payments
                where application_id = v_row.id and status in ('pending','verified')) then
      raise exception 'payment_already_submitted';
    end if;
    perform public.add_enrollment_payment(v_row.id, v_uid, v_pay);
  end if;

  return jsonb_build_object('id', v_row.id, 'application_number', v_row.application_number,
    'status', v_row.status, 'kind', v_row.kind, 'payment_submitted', v_has_pay);
end $$;
revoke all on function public.submit_application(jsonb) from public, anon;
grant execute on function public.submit_application(jsonb) to authenticated;

create or replace function public.submit_enrollment_payment(p_application uuid, p jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_app public.enrollment_applications%rowtype;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  perform pg_advisory_xact_lock(hashtext(v_uid::text));
  select * into v_app from public.enrollment_applications where id = p_application and user_id = v_uid;
  if not found then raise exception 'not_found'; end if;
  if not v_app.payment_required or v_app.status not in ('payment_pending','needs_info') then
    raise exception 'payment_not_expected';
  end if;
  if exists (select 1 from public.enrollment_payments where application_id = v_app.id and status in ('pending','verified')) then
    raise exception 'payment_already_submitted';
  end if;
  if (select count(*) from public.enrollment_payments where user_id = v_uid and created_at > now() - interval '24 hours') >= 6 then
    raise exception 'too_many';
  end if;
  perform public.add_enrollment_payment(v_app.id, v_uid, p);
  update public.enrollment_applications set status = 'submitted', updated_at = now() where id = v_app.id;
  return true;
end $$;
revoke all on function public.submit_enrollment_payment(uuid, jsonb) from public, anon;
grant execute on function public.submit_enrollment_payment(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 5. TRIGGERS: approval rules, student ID, course access, history
-- ---------------------------------------------------------------------
create or replace function public.application_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  -- Who applied can never be changed.
  new.user_id := old.user_id;
  new.application_number := old.application_number;
  new.kind := old.kind;
  if new.status = 'approved' and new.kind = 'class' then
    if coalesce(trim(new.assigned_class),'') = '' or coalesce(trim(new.assigned_course_slug),'') = ''
       or coalesce(trim(new.shift),'') = '' then
      raise exception 'approval_needs_class_course_shift';
    end if;
    if old.status <> 'approved' and new.payment_required and not exists (
         select 1 from public.enrollment_payments where application_id = new.id and status = 'verified') then
      raise exception 'approval_needs_verified_payment';
    end if;
  end if;
  return new;
end $$;

create or replace function public.application_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if tg_op = 'INSERT' then
    insert into public.application_events (application_id, event, to_value, actor)
    values (new.id, 'created', new.status, auth.uid());
    return new;
  end if;
  if new.status is distinct from old.status then
    insert into public.application_events (application_id, event, from_value, to_value, actor)
    values (new.id, 'status', old.status, new.status, auth.uid());
  end if;
  if new.payment_required is distinct from old.payment_required then
    insert into public.application_events (application_id, event, from_value, to_value, actor)
    values (new.id, 'payment required', old.payment_required::text, new.payment_required::text, auth.uid());
  end if;

  if new.kind = 'class' and new.status = 'approved' then
    insert into public.profiles (id, username, full_name, role, must_change_password)
    values (new.user_id, 'student-' || substr(replace(new.user_id::text,'-',''), 1, 10), new.student_name, 'student', false)
    on conflict (id) do nothing;
    -- Student ID format: EE-<2-digit year>-<4-digit serial>, e.g. EE-26-0001
    select student_code into v_code from public.profiles where id = new.user_id;
    if v_code is null then
      v_code := 'EE-' || to_char(now(),'YY') || '-' || lpad(nextval('public.student_code_seq')::text, 4, '0');
      update public.profiles set student_code = v_code, full_name = coalesce(full_name, new.student_name), updated_at = now()
       where id = new.user_id;
    end if;
    insert into public.student_assignments (user_id, course_slug, class_label, shift, application_id, updated_at)
    values (new.user_id, trim(new.assigned_course_slug), trim(new.assigned_class), trim(new.shift), new.id, now())
    on conflict (user_id) do update set course_slug = excluded.course_slug, class_label = excluded.class_label,
      shift = excluded.shift, application_id = excluded.application_id, updated_at = now();
  elsif old.status = 'approved' and new.status <> 'approved' then
    -- Approval withdrawn: remove only the access this application granted.
    delete from public.student_assignments where user_id = new.user_id and application_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists application_before_update on public.enrollment_applications;
create trigger application_before_update before update on public.enrollment_applications
  for each row execute function public.application_before_update();
drop trigger if exists application_after_change on public.enrollment_applications;
create trigger application_after_change after insert or update on public.enrollment_applications
  for each row execute function public.application_after_change();

create or replace function public.payment_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Only the review result may change; the submitted facts are frozen.
  new.application_id := old.application_id; new.user_id := old.user_id; new.method := old.method;
  new.sender_number := old.sender_number; new.transaction_id := old.transaction_id;
  new.amount := old.amount; new.receipt_path := old.receipt_path;
  if new.status is distinct from old.status then
    new.reviewed_by := auth.uid(); new.reviewed_at := now();
    insert into public.application_events (application_id, event, from_value, to_value, actor)
    values (old.application_id, 'payment ' || old.transaction_id, old.status, new.status, auth.uid());
    if new.status = 'rejected' then
      update public.enrollment_applications set status = 'payment_pending'
       where id = old.application_id and status in ('submitted','under_review');
    end if;
  else
    new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at;
  end if;
  return new;
end $$;
drop trigger if exists payment_before_update on public.enrollment_payments;
create trigger payment_before_update before update on public.enrollment_payments
  for each row execute function public.payment_before_update();

create or replace function public.log_export(p_what text, p_filters jsonb, p_rows int)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'unauthorized'; end if;
  insert into public.audit_log (actor, action, detail)
  values (auth.uid(), 'EXPORT ' || left(coalesce(p_what,''), 60),
          jsonb_build_object('filters', coalesce(p_filters,'{}'::jsonb), 'rows', p_rows));
  return true;
end $$;
revoke all on function public.log_export(text, jsonb, int) from public, anon;
grant execute on function public.log_export(text, jsonb, int) to authenticated;

-- ---------------------------------------------------------------------
-- 6. SECURITY OF THE NEW TABLES
-- ---------------------------------------------------------------------
alter table public.enrollment_applications enable row level security;
alter table public.enrollment_payments enable row level security;
alter table public.internal_notes enable row level security;
alter table public.application_events enable row level security;
alter table public.centre_info enable row level security;

-- Supabase grants everything on new tables by default, so start from zero.
revoke all on public.enrollment_applications, public.enrollment_payments, public.internal_notes,
  public.application_events, public.centre_info from public, anon, authenticated;
grant select, update, delete on public.enrollment_applications to authenticated;
grant select, update on public.enrollment_payments to authenticated;
grant select, insert, delete on public.internal_notes to authenticated;
grant select on public.application_events to authenticated;
grant select, insert, update, delete on public.centre_info to authenticated;
revoke all on sequence public.student_code_seq, public.application_number_seq from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. REPLACE POLICIES
-- Every old policy on these tables is removed first: policies add together,
-- so one forgotten permissive policy would keep the table open.
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public' and tablename in (
      'enrollment_applications','enrollment_payments','internal_notes','application_events','centre_info',
      'profiles','courses','course_subjects','learning_items','routine','notices','teachers','addons',
      'exam_events','testimonials','bill_payments','support_requests','student_problems','addon_requests',
      'exam_registrations','password_requests','audit_log')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Admin has full access everywhere.
do $$
declare t text;
begin
  foreach t in array array[
    'enrollment_applications','enrollment_payments','internal_notes','centre_info','profiles','courses',
    'course_subjects','learning_items','routine','notices','teachers','addons','exam_events','testimonials',
    'bill_payments','support_requests','student_problems','addon_requests','exam_registrations','password_requests']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy ev_admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

create policy ev_own_read on public.enrollment_applications for select to authenticated using (user_id = (select auth.uid()));
create policy ev_own_read on public.enrollment_payments for select to authenticated using (user_id = (select auth.uid()));
create policy ev_admin_read on public.application_events for select to authenticated using (public.is_admin());
create policy ev_audience_read on public.centre_info for select to authenticated
  using ((audience = 'applicant' and (public.has_application() or public.is_enrolled()))
      or (audience = 'enrolled' and public.is_enrolled()));

-- A student sees only their own profile.
create policy ev_own_read on public.profiles for select to authenticated using (id = (select auth.uid()));

-- Published courses stay public: the class pages list what each class offers.
-- Everything a student learns from (subjects, materials, exams) is for that course only.
create policy ev_course_read on public.courses for select to anon, authenticated
  using (published or public.has_course(slug));
create policy ev_course_read on public.course_subjects for select to anon, authenticated
  using (published and public.has_course(course_slug));
create policy ev_course_read on public.learning_items for select to anon, authenticated
  using (published and (public.has_course(course_slug)
    or exists (select 1 from public.course_subjects s where s.id = subject_id and public.has_course(s.course_slug))));
create policy ev_course_read on public.exam_events for select to anon, authenticated
  using (published and public.has_course(course_slug));

-- Routine, notices, teachers and add-ons: enrolled students only.
create policy ev_enrolled_read on public.routine for select to anon, authenticated using (published and public.is_enrolled());
create policy ev_enrolled_read on public.notices for select to anon, authenticated using (published and public.is_enrolled());
create policy ev_enrolled_read on public.teachers for select to anon, authenticated using (published and public.is_enrolled());
create policy ev_enrolled_read on public.addons for select to anon, authenticated using (active and public.is_enrolled());

-- Testimonials: feature is off until Admin switches it on. Always moderated.
create policy ev_public_read on public.testimonials for select to anon, authenticated
  using (published and public.testimonials_enabled());
create policy ev_own_read on public.testimonials for select to authenticated using (user_id = (select auth.uid()));
create policy ev_enrolled_submit on public.testimonials for insert to authenticated
  with check (public.testimonials_enabled() and public.is_enrolled()
              and user_id = (select auth.uid()) and published = false);
revoke insert, update, delete on public.testimonials from anon;

-- Students can create requests, but cannot pre-approve or pre-answer them.
create policy ev_own_read on public.bill_payments for select to authenticated using (user_id = (select auth.uid()));
create policy ev_own_insert on public.bill_payments for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'under_review' and exists (
    select 1 from public.monthly_bills b where b.id = bill_id and b.user_id = (select auth.uid())
      and b.status in ('upcoming','due','overdue')));
create policy ev_own_read on public.support_requests for select to authenticated using (user_id = (select auth.uid()));
create policy ev_own_insert on public.support_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'received' and admin_notes is null);
create policy ev_own_read on public.student_problems for select to authenticated using (user_id = (select auth.uid()));
create policy ev_own_insert on public.student_problems for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'received' and solution is null and public.is_enrolled());
create policy ev_own_read on public.addon_requests for select to authenticated using (user_id = (select auth.uid()));
create policy ev_own_insert on public.addon_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'requested' and public.is_enrolled());
create policy ev_own_read on public.exam_registrations for select to authenticated using (user_id = (select auth.uid()));
create policy ev_own_insert on public.exam_registrations for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.exam_events x where x.id = event_id and public.has_course(x.course_slug)
      and (x.registration_deadline is null or x.registration_deadline > now())));

-- "Forgot password" requests: anyone may ask, only admin may read.
revoke select, update, delete on public.password_requests from anon;
create policy ev_anyone_ask on public.password_requests for insert to anon, authenticated
  with check (status = 'pending' and length(username) between 3 and 120 and length(coalesce(phone,'')) <= 20);

create or replace function public.password_request_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.password_requests
       where lower(username) = lower(new.username) and created_at > now() - interval '24 hours') >= 3
     or (select count(*) from public.password_requests where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'too_many';
  end if;
  return new;
end $$;
drop trigger if exists password_request_limit on public.password_requests;
create trigger password_request_limit before insert on public.password_requests
  for each row execute function public.password_request_limit();

-- A submitted bill payment moves its bill to "under review".
create or replace function public.bill_payment_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.monthly_bills set status = 'under_review' where id = new.bill_id and user_id = new.user_id;
  return new;
end $$;
drop trigger if exists bill_payment_after_insert on public.bill_payments;
create trigger bill_payment_after_insert after insert on public.bill_payments
  for each row execute function public.bill_payment_after_insert();

-- Audit log: only admins write, and only under their own name. Nobody edits or deletes.
revoke all on public.audit_log from anon;
revoke update, delete on public.audit_log from authenticated;
grant select, insert on public.audit_log to authenticated;
create policy ev_admin_read on public.audit_log for select to authenticated using (public.is_admin());
create policy ev_admin_insert on public.audit_log for insert to authenticated
  with check (public.is_admin() and (actor is null or actor = (select auth.uid())));

-- The old no-account orientation form is closed. Its records are kept.
do $$
begin
  if to_regprocedure('public.create_orientation_booking(jsonb)') is not null then
    revoke execute on function public.create_orientation_booking(jsonb) from public, anon, authenticated;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 8. STORAGE
-- ---------------------------------------------------------------------
-- Payment receipts are PRIVATE: each student has a folder named by account id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-receipts', 'payment-receipts', false, 5242880,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ev_receipt_insert on storage.objects;
create policy ev_receipt_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists ev_receipt_read on storage.objects;
create policy ev_receipt_read on storage.objects for select to authenticated
  using (bucket_id = 'payment-receipts'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
drop policy if exists ev_receipt_delete on storage.objects;
create policy ev_receipt_delete on storage.objects for delete to authenticated
  using (bucket_id = 'payment-receipts' and public.is_admin());

-- Website media: limit size and file types.
update storage.buckets set file_size_limit = 52428800, allowed_mime_types = array[
  'image/jpeg','image/png','image/webp','image/avif','image/gif','image/svg+xml','image/x-icon','image/vnd.microsoft.icon',
  'video/mp4','video/webm','video/quicktime','application/pdf','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
where id = 'site-media';

-- ---------------------------------------------------------------------
-- 9. DEFAULT SETTINGS (never overwrite what is already saved)
-- ---------------------------------------------------------------------
insert into public.settings (key, value) values
('enrollment', '{"require_payment": true, "receipt_enabled": false, "methods": {
   "bKash":  {"enabled": false, "number": "01726351359"},
   "Nagad":  {"enabled": false, "number": "01726351359"},
   "Rocket": {"enabled": false, "number": "01726351359"}}}'::jsonb),
('visibility', '{"testimonials": false, "student_voices_nav": false, "facebook": false, "youtube": false, "stats": false, "about_map": false}'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- 10. THREE DATA FIXES (each is limited to the original sample values)
-- ---------------------------------------------------------------------
-- a) WhatsApp contact: replace the sample value (the payment number) with the real contact.
update public.settings set value = jsonb_set(value, '{whatsapp}', '"8801405172842"'), updated_at = now()
where key = 'contact' and regexp_replace(coalesce(value ->> 'whatsapp',''), '[^0-9]', '', 'g') in ('', '8801726351359');
-- b) Unpublish (not delete) the two invented sample testimonials.
update public.testimonials set published = false
where (name = 'Mrs. Salma Khatun' and quote_en like 'Eduverse transformed my son%')
   or (name = 'Rafid Ahmed' and quote_en like 'The concept notes and weekly exams%');
-- c) Legacy accounts that already have a course receive a student ID.
update public.profiles p set student_code = 'EE-' || to_char(now(),'YY') || '-' || lpad(nextval('public.student_code_seq')::text, 4, '0')
where p.student_code is null and p.role = 'student'
  and exists (select 1 from public.student_assignments a where a.user_id = p.id);

commit;
notify pgrst, 'reload schema';
select 'Eduverse upgrade migration applied.' as status;
