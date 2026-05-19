-- ============================================================
-- Migration v2 — Gov Contributions + Employment Status
-- Run this in Supabase SQL Editor (safe to run multiple times)
--
-- This is the ONLY file you need to run if you already have the
-- original schema.sql tables in Supabase. It adds all missing
-- columns and creates the contribution_settings table without
-- touching existing data.
-- ============================================================

-- 1. Employees — employment status + benefit toggles
alter table employees
  add column if not exists employment_status text not null default 'regular'
    check (employment_status in ('regular', 'probationary', 'contractual')),
  add column if not exists has_sss        boolean not null default true,
  add column if not exists has_philhealth boolean not null default true,
  add column if not exists has_pagibig    boolean not null default true;

-- 2. Payroll entries — per-entry contribution amounts
alter table payroll_entries
  add column if not exists sss_employee        numeric(10,2) not null default 0,
  add column if not exists sss_employer        numeric(10,2) not null default 0,
  add column if not exists philhealth_employee numeric(10,2) not null default 0,
  add column if not exists philhealth_employer numeric(10,2) not null default 0,
  add column if not exists pagibig_employee    numeric(10,2) not null default 0,
  add column if not exists pagibig_employer    numeric(10,2) not null default 0;

-- 3. Contribution settings (singleton — one row only)
create table if not exists contribution_settings (
  id                    uuid default gen_random_uuid() primary key,
  -- PhilHealth: total premium rate; split 50/50 between employee and employer
  philhealth_rate       numeric(7,4) not null default 0.0500,
  -- Pag-IBIG
  pagibig_employee_rate numeric(7,4) not null default 0.0200,
  pagibig_employer_rate numeric(7,4) not null default 0.0200,
  pagibig_salary_cap    numeric(10,2) not null default 10000.00,
  -- SSS (rate-based using Monthly Salary Credit)
  -- Employee: 4.5%, Employer: 9.5% + ₱10 EC, MSC ₱5,000–₱35,000
  sss_employee_rate     numeric(7,4) not null default 0.0450,
  sss_employer_rate     numeric(7,4) not null default 0.0950,
  sss_ec_amount         numeric(10,2) not null default 10.00,
  sss_min_msc           numeric(10,2) not null default 5000.00,
  sss_max_msc           numeric(10,2) not null default 35000.00,
  updated_at            timestamptz default now()
);

-- Seed default row if empty
insert into contribution_settings (
  id, philhealth_rate,
  pagibig_employee_rate, pagibig_employer_rate, pagibig_salary_cap,
  sss_employee_rate, sss_employer_rate, sss_ec_amount, sss_min_msc, sss_max_msc
)
select
  gen_random_uuid(), 0.0500,
  0.0200, 0.0200, 10000.00,
  0.0450, 0.0950, 10.00, 5000.00, 35000.00
where not exists (select 1 from contribution_settings);

-- Updated_at trigger
create trigger if not exists contribution_settings_updated_at
  before update on contribution_settings
  for each row execute function update_updated_at();

-- RLS
alter table contribution_settings enable row level security;
drop policy if exists "anon_all" on contribution_settings;
create policy "anon_all" on contribution_settings for all using (true) with check (true);

-- ============================================================
-- Notes on the payroll formula:
--
-- SSS (fixed amounts — 2nd cutoff only):
--   Employee: ₱250.00   Employer: ₱510.00
--   1st cutoff: ₱0 for both
--
-- PhilHealth (rate-based, every cutoff):
--   Employee share = (monthly_salary × philhealth_rate) / 4
--   Employer share = same
--
-- Pag-IBIG (rate-based, every cutoff):
--   Base = min(monthly_salary, pagibig_salary_cap)
--   Employee = (base × pagibig_employee_rate) / 2
--   Employer = (base × pagibig_employer_rate) / 2
--
-- Net Pay = Gross + Additions
--         − Cash Advance Deduction
--         − Other Deductions
--         − SSS Employee
--         − PhilHealth Employee
--         − Pag-IBIG Employee
--
-- Employer cost (NOT deducted from employee):
--   SSS Employer + PhilHealth Employer + Pag-IBIG Employer
--
-- Total Company Payroll Cost = Gross + Employer Contributions
-- ============================================================
