// ── Constants ────────────────────────────────────────────────

export const BUSINESSES = ['Home Stay Hotel', 'The Resthouse Zamboanga']

export const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
]

export const PAY_TYPE_LABELS = {
  fixed:       'Fixed',
  daily:       'Daily',
  per_booking: 'Per Booking',
}

export const PAYMENT_METHOD_LABELS = {
  cash:          'Cash',
  bank_transfer: 'Bank Transfer',
  gcash:         'GCash',
}

export const EMPLOYMENT_STATUS_LABELS = {
  regular:       'Regular',
  probationary:  'Probationary',
  contractual:   'Contractual',
}

// ── Payroll computation ──────────────────────────────────────

export function computeGrossPay(employee, daysWorked = 0, bookingsWorked = 0) {
  const type = employee.pay_type
  if (type === 'fixed')       return Number(employee.monthly_salary) / 2
  if (type === 'daily')       return Number(employee.daily_rate) * Number(daysWorked)
  if (type === 'per_booking') return Number(employee.per_booking_rate) * Number(bookingsWorked)
  return 0
}

// govDeductions = sum of sss_employee + philhealth_employee + pagibig_employee
export function computeNetPay(gross, additions, caDeduction, otherDeductions, govDeductions = 0) {
  return (
    Number(gross) +
    Number(additions) -
    Number(caDeduction) -
    Number(otherDeductions) -
    Number(govDeductions)
  )
}

// ── Government contributions ─────────────────────────────────

const SSS_EMPLOYEE_FIXED = 250
const SSS_EMPLOYER_FIXED = 510

function r2(v) { return Math.round(v * 100) / 100 }
function zero() { return { sssEmp: 0, sssEmpR: 0, phEmp: 0, phEmpR: 0, pagEmp: 0, pagEmpR: 0 } }

/**
 * Compute per-cutoff government contributions for one employee.
 *
 * SSS: fixed ₱250 employee / ₱510 employer — 2nd cutoff only.
 * PhilHealth & Pag-IBIG: rate-based from contribution_settings, each cutoff.
 *
 * @param employee  - employee row
 * @param grossPay  - gross pay for this cutoff
 * @param settings  - contribution_settings row from DB
 * @param cutoff    - 1 or 2
 */
export function computeContributions(employee, grossPay, settings, cutoff = 1) {
  if (!employee) return zero()

  const gross = Number(grossPay)

  // For daily/per-booking: if no work entered yet, skip all contributions
  if (employee.pay_type !== 'fixed' && gross === 0) return zero()

  // Monthly salary equivalent for rate purposes
  const monthly = employee.pay_type === 'fixed'
    ? Number(employee.monthly_salary)
    : gross * 2

  const result = zero()

  // ── SSS — fixed amounts, no settings needed, 2nd cutoff only ──
  if (employee.has_sss && cutoff === 2) {
    result.sssEmp  = SSS_EMPLOYEE_FIXED
    result.sssEmpR = SSS_EMPLOYER_FIXED
  }

  // ── PhilHealth & Pag-IBIG — require settings ─────────────
  if (settings) {
    if (employee.has_philhealth) {
      const totalMonthly = monthly * Number(settings.philhealth_rate)
      result.phEmp  = r2(totalMonthly / 4)  // employee 50%, per cutoff ÷2
      result.phEmpR = r2(totalMonthly / 4)  // employer 50%, per cutoff ÷2
    }

    if (employee.has_pagibig) {
      const base = Math.min(monthly, Number(settings.pagibig_salary_cap))
      result.pagEmp  = r2((base * Number(settings.pagibig_employee_rate)) / 2)
      result.pagEmpR = r2((base * Number(settings.pagibig_employer_rate)) / 2)
    }
  }

  return result
}

export function totalGovEmployee(c) {
  return (c?.sssEmp ?? 0) + (c?.phEmp ?? 0) + (c?.pagEmp ?? 0)
}

export function totalGovEmployer(c) {
  return (c?.sssEmpR ?? 0) + (c?.phEmpR ?? 0) + (c?.pagEmpR ?? 0)
}

// ── Date helpers ─────────────────────────────────────────────

export function getCutoffDates(year, month, cutoff) {
  const m = String(month).padStart(2, '0')
  if (cutoff === 1) return { start: `${year}-${m}-01`, end: `${year}-${m}-15` }
  const lastDay = new Date(year, month, 0).getDate()
  return { start: `${year}-${m}-16`, end: `${year}-${m}-${lastDay}` }
}

export function currentCutoff() {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1, cutoff: now.getDate() <= 15 ? 1 : 2 }
}

// ── Formatting ────────────────────────────────────────────────

export function fmt(amount) {
  if (amount === null || amount === undefined || isNaN(Number(amount))) return '₱0.00'
  return '₱' + Number(amount).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function fmtDate(dateStr) {
  if (!dateStr) return '—'
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

export function cutoffLabel(cutoff) {
  return cutoff === 1 ? '1st Cutoff (1–15)' : '2nd Cutoff (16–End)'
}
