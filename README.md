# Payroll Manager
### Home Stay Hotel & The Resthouse Zamboanga

A fast, clean payroll management app for owner/manager use.
Built with React + Vite + Tailwind CSS + Supabase.

---

## Quick Setup

### 1. Create your Supabase project
1. Go to [supabase.com](https://supabase.com) → New Project
2. Name it (e.g. `payroll-hsh`)
3. Set a strong database password → Create Project

### 2. Run the SQL schema
1. In your Supabase dashboard → **SQL Editor**
2. Open `supabase/schema.sql` from this project
3. Paste the entire contents → **Run**

This creates all tables, RLS policies, triggers, and sample seed data.

### 3. Get your API keys
In your Supabase dashboard → **Settings → API**:
- Copy **Project URL**
- Copy **anon / public** key

### 4. Set environment variables
```bash
cp .env.example .env
```
Edit `.env`:
```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### 5. Install & run
```bash
npm install
npm run dev
```

Open [http://localhost:5174](http://localhost:5174)

---

## Supabase Security (RLS)

This app uses **Option 2: RLS enabled with anon-access policies**.

- RLS is enabled on all tables (best practice)
- A single `anon_all` policy on each table allows full read/write for the `anon` role
- The anon key is safe to use in the frontend as long as you keep it out of public Git repos
- When you're ready to add authentication, simply replace the anon policies with `auth.uid()` checks

> **Keep your `.env` out of version control.** The `.gitignore` already excludes it.

---

## Pages

| Page | Purpose |
|------|---------|
| **Dashboard** | Current cutoff snapshot — totals, paid/unpaid, quick summary table |
| **Employees** | Add, edit, archive employees. Supports Fixed, Daily, and Per Booking pay types |
| **Payroll** | Generate payroll per cutoff. Edit entries, mark paid, track payment method |
| **Cash Advances** | Log advances. Auto-deducted when payroll is generated for the matched period |
| **Reports** | Full summary table, per-employee printable payslip, CSV export |

---

## Payroll Computation

| Pay Type | Gross Pay Formula |
|----------|-------------------|
| Fixed | Monthly salary ÷ 2 |
| Daily | Daily rate × Days worked |
| Per Booking | Per-booking rate × Bookings worked |

**Net Pay** = Gross + Additions − Cash Advance Deduction − Other Deductions

---

## Payroll Workflow

1. Go to **Payroll** → select Month + Cutoff + Business
2. Click **Generate Payroll** → entries are created for all active employees
   - Fixed employees: gross is auto-computed
   - Daily / Per Booking: enter days/bookings in the Edit modal
   - Pending cash advances matching the period are **auto-deducted**
3. Click **Edit** (pencil icon) to add bonuses or other deductions
4. Click **Mark Paid** → enter payment method + date
5. Go to **Reports** to print payslips or export CSV

---

## Tech Stack

- **React 18** + **React Router 6**
- **Vite 5**
- **Tailwind CSS 3**
- **Supabase** (PostgreSQL + RLS)
- **Lucide React** (icons)
