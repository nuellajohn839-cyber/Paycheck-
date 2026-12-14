-- PayChase Two-Role Database Schema & Row Level Security Policies for Supabase
-- Run this SQL in your Supabase SQL Editor.
-- Enforces strict OWNER vs CUSTOMER separation at the PostgreSQL layer.

create extension if not exists "pgcrypto";

-- 1. Platform Settings & Founder Identity (Single-row config table)
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  founder_email text not null default 'nuellajohn839@gmail.com',
  founder_display_name text not null default 'Your Name (Founder)',
  founder_title text not null default 'Founder & CEO',
  brand_name text not null default 'PayChase',
  brand_tagline text not null default 'Get paid. Stay in control.',
  support_email text not null default 'support@paychase.app',
  allow_new_registrations boolean not null default true,
  starter_plan_ngn integer not null default 2000,
  pro_plan_ngn integer not null default 4000,
  starter_paystack_url text not null default '',
  pro_paystack_url text not null default '',
  payment_instructions text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.platform_settings add column if not exists starter_paystack_url text not null default '';
alter table public.platform_settings add column if not exists pro_paystack_url text not null default '';
alter table public.platform_settings add column if not exists payment_instructions text not null default '';

insert into public.platform_settings (id)
values (1)
on conflict (id) do nothing;

-- 2. User Profiles (Stores authoritative role and subscription state)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  role text not null default 'CUSTOMER' check (role in ('OWNER', 'CUSTOMER')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  full_name text not null default '',
  business_name text not null default '',
  phone text not null default '',
  business_address text not null default '',
  bank_details text not null default '',
  default_currency text not null default 'NGN' check (default_currency in ('NGN', 'USD', 'GBP', 'EUR')),
  default_payment_terms_days integer not null default 14 check (default_payment_terms_days between 0 and 365),
  invoice_prefix text not null default 'INV',
  default_country_code text not null default '+234',
  subscription_plan text not null default 'free' check (subscription_plan in ('free', 'starter', 'pro')),
  subscription_status text not null default 'free_tier' check (subscription_status in ('free_tier', 'pending_verification', 'active', 'past_due', 'cancelled')),
  billing_cycle_start date,
  billing_cycle_end date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safely upgrade an existing starter `profiles` table if one already existed
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists role text not null default 'CUSTOMER';
alter table public.profiles add column if not exists account_status text not null default 'active';
alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists business_name text not null default '';
alter table public.profiles add column if not exists phone text not null default '';
alter table public.profiles add column if not exists business_address text not null default '';
alter table public.profiles add column if not exists bank_details text not null default '';
alter table public.profiles add column if not exists default_currency text not null default 'NGN';
alter table public.profiles add column if not exists default_payment_terms_days integer not null default 14;
alter table public.profiles add column if not exists invoice_prefix text not null default 'INV';
alter table public.profiles add column if not exists default_country_code text not null default '+234';
alter table public.profiles add column if not exists subscription_plan text not null default 'free';
alter table public.profiles add column if not exists subscription_status text not null default 'free_tier';
alter table public.profiles add column if not exists billing_cycle_start date;
alter table public.profiles add column if not exists billing_cycle_end date;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

drop trigger if exists trg_enforce_profile_privileges on public.profiles;

-- Backfill email & authoritative role for any pre-existing auth users
update public.profiles p
set
  email = coalesce(nullif(p.email, ''), u.email, ''),
  role = case
    when lower(coalesce(nullif(p.email, ''), u.email, '')) = lower((select founder_email from public.platform_settings where id = 1))
      then 'OWNER'
    else coalesce(nullif(p.role, ''), 'CUSTOMER')
  end,
  account_status = coalesce(nullif(p.account_status, ''), 'active'),
  full_name = coalesce(p.full_name, ''),
  updated_at = coalesce(p.updated_at, now())
from auth.users u
where p.id = u.id;

-- Helper functions evaluated securely inside PostgreSQL
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.platform_settings ps on ps.id = 1
    where p.id = auth.uid()
      and p.role = 'OWNER'
      and p.account_status = 'active'
      and lower(p.email) = lower(ps.founder_email)
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.account_status = 'active'
  );
$$;

-- Trigger: Automatically assign OWNER only to the designated founder_email on insert,
-- and block non-owners from mutating privileged columns (role, account_status, subscription_status).
create or replace function public.enforce_profile_role_and_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_founder_email text;
begin
  select founder_email into v_founder_email from public.platform_settings where id = 1;

  if tg_op = 'INSERT' then
    if v_founder_email is not null and lower(new.email) = lower(v_founder_email) then
      new.role := 'OWNER';
    else
      new.role := 'CUSTOMER';
    end if;
    new.account_status := 'active';
    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- Only an active OWNER may modify another user's account_status or subscription state
    if not public.is_owner() then
      new.role := old.role;
      new.account_status := old.account_status;
      new.subscription_plan := old.subscription_plan;
      new.subscription_status := old.subscription_status;
      new.billing_cycle_start := old.billing_cycle_start;
      new.billing_cycle_end := old.billing_cycle_end;
    else
      -- Even OWNER cannot promote another user to OWNER or suspend the founder account
      if lower(new.email) <> lower(coalesce(v_founder_email, '')) then
        new.role := 'CUSTOMER';
      else
        new.role := 'OWNER';
        new.account_status := 'active';
      end if;
    end if;
    new.updated_at := now();
    return new;
  end if;

  return new;
end;
$$;

create trigger trg_enforce_profile_privileges
  before insert or update on public.profiles
  for each row
  execute function public.enforce_profile_role_and_privileges();

-- Auto-create profile row when a new auth user signs up
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_founder_email text;
  v_role text := 'CUSTOMER';
begin
  select founder_email into v_founder_email from public.platform_settings where id = 1;
  if v_founder_email is not null and lower(new.email) = lower(v_founder_email) then
    v_role := 'OWNER';
  end if;

  insert into public.profiles (
    id,
    email,
    role,
    full_name,
    business_name,
    default_currency
  )
  values (
    new.id,
    coalesce(new.email, ''),
    v_role,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'business_name', ''),
    coalesce(nullif(new.raw_user_meta_data->>'default_currency', ''), 'NGN')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();

alter table public.platform_settings enable row level security;

drop policy if exists "Anyone signed in can read public platform branding" on public.platform_settings;
create policy "Anyone signed in can read public platform branding"
  on public.platform_settings for select
  using (true);

drop policy if exists "Only OWNER can update platform settings" on public.platform_settings;
create policy "Only OWNER can update platform settings"
  on public.platform_settings for update
  using (public.is_owner())
  with check (public.is_owner());

alter table public.profiles enable row level security;

-- Remove any legacy starter-template policies on profiles so private records cannot leak
do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies where schemaname = 'public' and tablename = 'profiles'
  loop
    execute format('drop policy if exists %I on public.profiles', pol.policyname);
  end loop;
end $$;

create policy "Users can view own profile or OWNER can view all"
  on public.profiles for select
  using (auth.uid() = id or public.is_owner());

create policy "Users can insert own CUSTOMER profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile or OWNER can manage users"
  on public.profiles for update
  using (auth.uid() = id or public.is_owner())
  with check (auth.uid() = id or public.is_owner());

-- 3. Customers (Strictly user-isolated; suspended users blocked from writes)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text not null default '',
  phone text not null default '',
  business_name text not null default '',
  address text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customers_user_id_idx on public.customers(user_id);

alter table public.customers enable row level security;

drop policy if exists "Users can view own customers" on public.customers;
create policy "Users can view own customers"
  on public.customers for select
  using (auth.uid() = user_id);

drop policy if exists "Active users can insert own customers" on public.customers;
create policy "Active users can insert own customers"
  on public.customers for insert
  with check (auth.uid() = user_id and public.is_active_user());

drop policy if exists "Active users can update own customers" on public.customers;
create policy "Active users can update own customers"
  on public.customers for update
  using (auth.uid() = user_id and public.is_active_user())
  with check (auth.uid() = user_id and public.is_active_user());

drop policy if exists "Active users can delete own customers" on public.customers;
create policy "Active users can delete own customers"
  on public.customers for delete
  using (auth.uid() = user_id and public.is_active_user());

-- 4. Invoices (Strictly user-isolated)
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  invoice_number text not null,
  description text not null,
  currency text not null default 'NGN' check (currency in ('NGN', 'USD', 'GBP', 'EUR')),
  amount numeric(14, 2) not null check (amount > 0),
  amount_paid numeric(14, 2) not null default 0 check (amount_paid >= 0),
  status text not null default 'unpaid' check (status in ('unpaid', 'partially_paid', 'paid', 'overdue')),
  issue_date date not null,
  due_date date not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invoices_user_id_idx on public.invoices(user_id);
create index if not exists invoices_customer_id_idx on public.invoices(customer_id);

alter table public.invoices enable row level security;

drop policy if exists "Users can view own invoices" on public.invoices;
create policy "Users can view own invoices"
  on public.invoices for select
  using (auth.uid() = user_id);

drop policy if exists "Active users can insert own invoices" on public.invoices;
create policy "Active users can insert own invoices"
  on public.invoices for insert
  with check (auth.uid() = user_id and public.is_active_user());

drop policy if exists "Active users can update own invoices" on public.invoices;
create policy "Active users can update own invoices"
  on public.invoices for update
  using (auth.uid() = user_id and public.is_active_user())
  with check (auth.uid() = user_id and public.is_active_user());

drop policy if exists "Active users can delete own invoices" on public.invoices;
create policy "Active users can delete own invoices"
  on public.invoices for delete
  using (auth.uid() = user_id and public.is_active_user());

-- 5. Invoice Payments (Strictly user-isolated)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  payment_date date not null,
  method text not null default 'Bank Transfer',
  reference text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists payments_user_id_idx on public.payments(user_id);
create index if not exists payments_invoice_id_idx on public.payments(invoice_id);

alter table public.payments enable row level security;

drop policy if exists "Users can view own payments" on public.payments;
create policy "Users can view own payments"
  on public.payments for select
  using (auth.uid() = user_id);

drop policy if exists "Active users can insert own payments" on public.payments;
create policy "Active users can insert own payments"
  on public.payments for insert
  with check (auth.uid() = user_id and public.is_active_user());

drop policy if exists "Active users can update own payments" on public.payments;
create policy "Active users can update own payments"
  on public.payments for update
  using (auth.uid() = user_id and public.is_active_user())
  with check (auth.uid() = user_id and public.is_active_user());

drop policy if exists "Active users can delete own payments" on public.payments;
create policy "Active users can delete own payments"
  on public.payments for delete
  using (auth.uid() = user_id and public.is_active_user());

-- 6. Confirmed Reminder Logs (Strictly user-isolated)
create table if not exists public.reminder_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  channel text not null check (channel in ('whatsapp', 'copied_text')),
  template_type text not null check (template_type in ('upcoming', 'due', 'overdue')),
  message_preview text not null default '',
  confirmed_sent_at timestamptz not null default now()
);

create index if not exists reminder_logs_user_id_idx on public.reminder_logs(user_id);

alter table public.reminder_logs enable row level security;

drop policy if exists "Users can view own reminder logs" on public.reminder_logs;
create policy "Users can view own reminder logs"
  on public.reminder_logs for select
  using (auth.uid() = user_id);

drop policy if exists "Active users can insert own reminder logs" on public.reminder_logs;
create policy "Active users can insert own reminder logs"
  on public.reminder_logs for insert
  with check (auth.uid() = user_id and public.is_active_user());

-- 7. Subscription Payments (Verified billing ledger; customers can submit pending claims, only OWNER can verify)
create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('free', 'starter', 'pro')),
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'NGN' check (currency in ('NGN', 'USD')),
  provider text not null default 'Manual / Bank Transfer',
  payment_reference text not null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  notes text not null default '',
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists subscription_payments_user_id_idx on public.subscription_payments(user_id);

alter table public.subscription_payments enable row level security;

drop policy if exists "Users view own subscription payments or OWNER views all" on public.subscription_payments;
create policy "Users view own subscription payments or OWNER views all"
  on public.subscription_payments for select
  using (auth.uid() = user_id or public.is_owner());

drop policy if exists "Customers can only submit pending subscription payment references" on public.subscription_payments;
create policy "Customers can only submit pending subscription payment references"
  on public.subscription_payments for insert
  with check (
    (auth.uid() = user_id and public.is_active_user() and status = 'pending' and verified_by is null)
    or public.is_owner()
  );

drop policy if exists "Only OWNER can verify or update subscription payments" on public.subscription_payments;
create policy "Only OWNER can verify or update subscription payments"
  on public.subscription_payments for update
  using (public.is_owner())
  with check (public.is_owner());

-- 8. Customer Support Messages
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sender_name text not null,
  sender_email text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  admin_reply text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists support_messages_user_id_idx on public.support_messages(user_id);

alter table public.support_messages enable row level security;

drop policy if exists "Users view own support messages or OWNER views all" on public.support_messages;
create policy "Users view own support messages or OWNER views all"
  on public.support_messages for select
  using (auth.uid() = user_id or public.is_owner());

drop policy if exists "Active users can submit support messages" on public.support_messages;
create policy "Active users can submit support messages"
  on public.support_messages for insert
  with check (auth.uid() = user_id and public.is_active_user() and status = 'open');

drop policy if exists "Only OWNER can update support messages" on public.support_messages;
create policy "Only OWNER can update support messages"
  on public.support_messages for update
  using (public.is_owner())
  with check (public.is_owner());
