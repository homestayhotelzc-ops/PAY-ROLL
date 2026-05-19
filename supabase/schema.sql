-- ============================================================
-- Payroll App — Supabase Schema
-- Home Stay Hotel & The Resthouse Zamboanga
-- ============================================================
-- Run this in your Supabase SQL Editor (Dashboard → SQL Editor)
-- ============================================================

-- Drop in reverse dependency order (safe for re-runs)
drop table if exists cash_advances cascade;
drop table if exists payroll_entries cascade;
drop table if exists payroll_periods cascade;
drop table if exists employees cascade;

-- ------------------------------------------------------------
-- EMPLOYEES
-- ------------------------------------------------------------
create table employees (
  id               uuid default gen_random_uuid() primary key,
  name             text not null,
  business         text not null check (business in ('Home Stay Hotel', 'The Resthouse Zamboanga')),
  department       text,
  position         text,
  pay_type         text not null check (pay_type in ('fixed', 'daily', 'per_booking')),
  monthly_salary   numeric(10,2) default 0,
  daily_rate       numeric(10,2) default 0,
  per_booking_rate numeric(10,2) default 0,
  status           text default 'active' check (status in ('active', 'inactive')),
  -- Employment classification
  employment_status text not null default 'regular'
    check (employment_status in ('regular', 'probationary', 'contractual')),
  -- Government benefit toggles
  has_sss          boolean not null default true,
  has_philhealth   boolean not null default true,
  has_pagibig      boolean not null default true,
  notes            text,
  created_at       timestamptz default now(),
  updated_at       timestamptz default now()
);

-- ------------------------------------------------------------
-- PAYROLL PERIODS
-- ------------------------------------------------------------
create table payroll_periods (
  id          uuid default gen_random_uuid() primary key,
  year        integer not null,
  month       integer not null check (month between 1 and 12),
  cutoff      integer not null check (cutoff in (1, 2)),
  start_date  date not null,
  end_date    date not null,
  status      text default 'open' check (status in ('open', 'closed')),
  created_at  timestamptz default now(),
  unique (year, month, cutoff)
);

-- ------------------------------------------------------------
-- PAYROLL ENTRIES  (one per employee per period)
-- ------------------------------------------------------------
create table payroll_entries (
  id                      uuid default gen_random_uuid() primary key,
  period_id               uuid references payroll_periods(id) on delete cascade not null,
  employee_id             uuid references employees(id) on delete cascade not null,
  days_worked             numeric(5,2) default 0,
  bookings_worked         integer default 0,
  gross_pay               numeric(10,2) default 0,
  additions               numeric(10,2) default 0,
  addition_notes          text,
  cash_advance_deduction  numeric(10,2) default 0,
  other_deductions        numeric(10,2) default 0,
  other_deduction_notes   text,
  -- Government contributions (per cutoff)
  sss_employee            numeric(10,2) not null default 0,
  sss_employer            numeric(10,2) not null default 0,
  philhealth_employee     numeric(10,2) not null default 0,
  philhealth_employer     numeric(10,2) not null default 0,
  pagibig_employee        numeric(10,2) not null default 0,
  pagibig_employer        numeric(10,2) not null default 0,
  net_pay                 numeric(10,2) default 0,
  is_paid                 boolean default false,
  payment_method          text check (payment_method in ('cash', 'bank_transfer', 'gcash')),
  date_paid               date,
  notes                   text,
  created_at              timestamptz default now(),
  updated_at              timestamptz default now(),
  unique (period_id, employee_id)
);

-- ------------------------------------------------------------
-- CASH ADVANCES
-- ------------------------------------------------------------
create table cash_advances (
  id             uuid default gen_random_uuid() primary key,
  employee_id    uuid references employees(id) on delete cascade not null,
  date           date not null default current_date,
  amount         numeric(10,2) not null,
  reason         text,
  deduct_year    integer,
  deduct_month   integer check (deduct_month between 1 and 12),
  deduct_cutoff  integer check (deduct_cutoff in (1, 2)),
  status         text default 'pending' check (status in ('pending', 'deducted')),
  notes          text,
  created_at     timestamptz default now()
);

-- ------------------------------------------------------------
-- CONTRIBUTION SETTINGS  (singleton — one row)
-- ------------------------------------------------------------
create table contribution_settings (
  id                    uuid default gen_random_uuid() primary key,
  -- PhilHealth: total premium rate; split 50/50 between employee and employer
  philhealth_rate       numeric(7,4) not null default 0.0500,
  -- Pag-IBIG
  pagibig_employee_rate numeric(7,4) not null default 0.0200,
  pagibig_employer_rate numeric(7,4) not null default 0.0200,
  pagibig_salary_cap    numeric(10,2) not null default 10000.00,
  -- SSS: columns kept for future use; app currently uses fixed ₱250/₱510 amounts
  sss_employee_rate     numeric(7,4) not null default 0.0450,
  sss_employer_rate     numeric(7,4) not null default 0.0950,
  sss_ec_amount         numeric(10,2) not null default 10.00,
  sss_min_msc           numeric(10,2) not null default 5000.00,
  sss_max_msc           numeric(10,2) not null default 35000.00,
  updated_at            timestamptz default now()
);

-- ------------------------------------------------------------
-- UPDATED_AT TRIGGER
-- ------------------------------------------------------------
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger employees_updated_at
  before update on employees
  for each row execute function update_updated_at();

create trigger payroll_entries_updated_at
  before update on payroll_entries
  for each row execute function update_updated_at();

create trigger contribution_settings_updated_at
  before update on contribution_settings
  for each row execute function update_updated_at();

-- ------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ------------------------------------------------------------
-- Strategy: Enable RLS but allow full access for the anon role.
-- This is the recommended approach for a no-auth owner-only app.
-- It keeps RLS enabled (so it's easy to tighten later when you
-- add authentication), while still allowing all operations now.
-- Simply set VITE_SUPABASE_ANON_KEY and you're good to go.
-- ------------------------------------------------------------

alter table employees             enable row level security;
alter table payroll_periods       enable row level security;
alter table payroll_entries       enable row level security;
alter table cash_advances         enable row level security;
alter table contribution_settings enable row level security;

create policy "anon_all" on employees             for all using (true) with check (true);
create policy "anon_all" on payroll_periods       for all using (true) with check (true);
create policy "anon_all" on payroll_entries       for all using (true) with check (true);
create policy "anon_all" on cash_advances         for all using (true) with check (true);
create policy "anon_all" on contribution_settings for all using (true) with check (true);

-- ------------------------------------------------------------
-- SEED: Contribution settings (singleton)
-- ------------------------------------------------------------
insert into contribution_settings default values;

-- ------------------------------------------------------------
-- SAMPLE SEED DATA  (optional — delete if not needed)
-- ------------------------------------------------------------
insert into employees (name, business, department, position, pay_type, monthly_salary, daily_rate, per_booking_rate, status, employment_status, has_sss, has_philhealth, has_pagibig) values
  ('Maria Santos',   'Home Stay Hotel',         'Front Desk',  'Receptionist',  'fixed',       18000, 0,   0,   'active', 'regular',      true, true, true),
  ('Juan dela Cruz', 'Home Stay Hotel',         'Housekeeping','Room Attendant', 'daily',       0,    600, 0,   'active', 'regular',      true, true, true),
  ('Ana Reyes',      'The Resthouse Zamboanga', 'Management',  'Supervisor',    'fixed',       22000, 0,   0,   'active', 'regular',      true, true, true),
  ('Pedro Lim',      'The Resthouse Zamboanga', 'F&B',         'Server',        'per_booking', 0,    0,   350, 'active', 'contractual',  false, false, false),
  ('Rosa Gomez',     'Home Stay Hotel',         'Housekeeping','Laundry Staff',  'daily',       0,    550, 0,   'active', 'regular',      true, true, true);
