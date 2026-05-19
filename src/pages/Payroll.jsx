import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { showToast } from '../lib/toast'
import {
  BUSINESSES, MONTHS, fmt, computeGrossPay, computeNetPay,
  computeContributions, totalGovEmployee, totalGovEmployer,
  getCutoffDates, cutoffLabel, currentCutoff, PAYMENT_METHOD_LABELS,
} from '../lib/payroll'
import { Zap, Pencil, CheckCircle2, RefreshCw, Receipt, AlertTriangle } from 'lucide-react'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Badge from '../components/ui/Badge'
import Spinner from '../components/ui/Spinner'
import EmptyState from '../components/ui/EmptyState'

// ── Helpers ──────────────────────────────────────────────────

function contribsFromEntry(e) {
  return {
    sssEmp: Number(e.sss_employee),  sssEmpR: Number(e.sss_employer),
    phEmp:  Number(e.philhealth_employee), phEmpR: Number(e.philhealth_employer),
    pagEmp: Number(e.pagibig_employee), pagEmpR: Number(e.pagibig_employer),
  }
}

// ── Payroll Row ───────────────────────────────────────────────

function PayrollRow({ entry, settings, cutoff, liveCA, rowEdit, onEditChange, onBlurSave, onEdit, onMarkPaid, onMarkUnpaid, saving }) {
  const emp      = entry.employees ?? {}
  const days     = rowEdit?.days_worked     !== undefined ? rowEdit.days_worked     : entry.days_worked
  const bookings = rowEdit?.bookings_worked !== undefined ? rowEdit.bookings_worked : entry.bookings_worked
  const isDirty  = rowEdit !== undefined

  const gross    = computeGrossPay(emp, days, bookings)
  const contribs = isDirty ? computeContributions(emp, gross, settings, cutoff) : contribsFromEntry(entry)
  const govDed   = totalGovEmployee(contribs)
  const empCost  = totalGovEmployer(contribs)
  const net      = computeNetPay(gross, entry.additions, liveCA, entry.other_deductions, govDed)

  const needsInput = (emp.pay_type === 'daily' && Number(days) === 0) ||
                     (emp.pay_type === 'per_booking' && Number(bookings) === 0)

  const inputCls = `w-16 text-center text-xs px-1.5 py-1 rounded-lg border focus:outline-none focus:ring-1 focus:ring-slate-300 transition-all ${
    needsInput ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-slate-200 bg-slate-50 text-slate-700'
  }`

  return (
    <tr className="hover:bg-slate-50/50 transition-colors group">
      <td className="px-3 py-2.5 sticky left-0 bg-white group-hover:bg-slate-50/50 transition-colors">
        <div className="flex items-center gap-1.5">
          {needsInput && <AlertTriangle size={11} className="text-amber-500 flex-shrink-0" />}
          <div>
            <div className="font-medium text-slate-900 text-xs leading-tight">{emp.name}</div>
            <div className="text-[10px] text-slate-400 leading-tight">{emp.position}</div>
          </div>
        </div>
      </td>

      <td className="px-3 py-2.5 text-center">
        {emp.pay_type === 'fixed' ? (
          <span className="text-[10px] text-slate-400">÷ 2</span>
        ) : emp.pay_type === 'daily' ? (
          <div className="flex items-center justify-center gap-1">
            <input type="number" min="0" step="0.5" value={days}
              onChange={e => onEditChange(entry.id, 'days_worked', e.target.value)}
              onBlur={() => isDirty && onBlurSave(entry, days, bookings)}
              className={inputCls}
            />
            <span className="text-[10px] text-slate-400">d</span>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-1">
            <input type="number" min="0" value={bookings}
              onChange={e => onEditChange(entry.id, 'bookings_worked', e.target.value)}
              onBlur={() => isDirty && onBlurSave(entry, days, bookings)}
              className={inputCls}
            />
            <span className="text-[10px] text-slate-400">b</span>
          </div>
        )}
      </td>

      <td className="px-3 py-2.5 text-right text-xs text-slate-700 font-medium">{fmt(gross)}</td>

      <td className="px-3 py-2.5 text-right text-xs">
        {govDed > 0
          ? <span className="text-red-500">−{fmt(govDed)}</span>
          : <span className="text-slate-300">—</span>}
      </td>

      <td className="px-3 py-2.5 text-right text-xs hidden md:table-cell">
        <div className="space-y-0.5">
          {Number(entry.additions) > 0 && <div className="text-emerald-600">+{fmt(entry.additions)}</div>}
          {liveCA > 0 && <div className="text-amber-600">CA −{fmt(liveCA)}</div>}
          {Number(entry.other_deductions) > 0 && <div className="text-red-400">−{fmt(entry.other_deductions)}</div>}
          {!Number(entry.additions) && !liveCA && !Number(entry.other_deductions) && (
            <span className="text-slate-300">—</span>
          )}
        </div>
      </td>

      <td className="px-3 py-2.5 text-right">
        <span className="font-bold text-slate-900 text-xs">{fmt(net)}</span>
        {saving && <span className="text-[9px] text-slate-400 ml-1">saving…</span>}
      </td>

      <td className="px-3 py-2.5 text-right text-[10px] text-violet-500 hidden lg:table-cell">
        {empCost > 0 ? fmt(empCost) : '—'}
      </td>

      <td className="px-3 py-2.5 text-center">
        <div className="flex flex-col items-center gap-0.5">
          <Badge variant={entry.is_paid ? 'paid' : 'unpaid'} />
          {entry.is_paid && entry.payment_method && (
            <span className="text-[9px] text-slate-400">{PAYMENT_METHOD_LABELS[entry.payment_method]}</span>
          )}
        </div>
      </td>

      <td className="px-3 py-2.5">
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => onEdit(entry)}
            className="p-1.5 rounded-lg text-slate-300 hover:text-slate-700 hover:bg-slate-100 transition-colors">
            <Pencil size={11} />
          </button>
          {!entry.is_paid ? (
            <button
              onClick={() => {
                if (needsInput && !window.confirm(`⚠ ${emp.name} has 0 ${emp.pay_type === 'daily' ? 'days' : 'bookings'} recorded. Mark paid anyway?`)) return
                onMarkPaid(entry)
              }}
              className="px-2 py-1 text-[10px] bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 transition-colors font-semibold whitespace-nowrap"
            >
              Mark Paid
            </button>
          ) : (
            <button onClick={() => onMarkUnpaid(entry)}
              className="px-2 py-1 text-[10px] bg-slate-100 text-slate-500 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap">
              Unpaid
            </button>
          )}
        </div>
      </td>
    </tr>
  )
}

// ── Page ──────────────────────────────────────────────────────

export default function Payroll() {
  const def = currentCutoff()
  const [year, setYear]       = useState(def.year)
  const [month, setMonth]     = useState(def.month)
  const [cutoff, setCutoff]   = useState(def.cutoff)
  const [business, setBusiness] = useState('all')

  const [period, setPeriod]     = useState(null)
  const [entries, setEntries]   = useState([])
  const [settings, setSettings] = useState(null)
  const [caMap, setCaMap]       = useState({})
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const [generating, setGenerating] = useState(false)

  const [rowEdits, setRowEdits]   = useState({})
  const [rowSaving, setRowSaving] = useState({})

  const [editModal, setEditModal] = useState(false)
  const [editEntry, setEditEntry] = useState(null)
  const [editEmp,   setEditEmp]   = useState(null)
  const [editForm,  setEditForm]  = useState({})
  const [editSaving, setEditSaving] = useState(false)
  const [editError,  setEditError]  = useState('')

  const [paidModal, setPaidModal]   = useState(false)
  const [paidEntry, setPaidEntry]   = useState(null)
  const [paidForm,  setPaidForm]    = useState({ payment_method: 'cash', date_paid: new Date().toISOString().split('T')[0] })
  const [paidSaving, setPaidSaving] = useState(false)

  // ── Fetch ─────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    setLoading(true); setError(null); setRowEdits({})
    try {
      const [{ data: p }, { data: sett }, { data: casForPeriod }] = await Promise.all([
        supabase.from('payroll_periods').select('*')
          .eq('year', year).eq('month', month).eq('cutoff', cutoff).maybeSingle(),
        supabase.from('contribution_settings').select('*').limit(1).maybeSingle(),
        supabase.from('cash_advances').select('employee_id, amount')
          .eq('deduct_year', year).eq('deduct_month', month).eq('deduct_cutoff', cutoff),
      ])

      setPeriod(p ?? null)
      setSettings(sett ?? null)

      const newCaMap = {}
      for (const ca of casForPeriod ?? []) {
        newCaMap[ca.employee_id] = (newCaMap[ca.employee_id] || 0) + Number(ca.amount)
      }
      setCaMap(newCaMap)

      if (!p) { setEntries([]); return }

      const { data, error: e } = await supabase
        .from('payroll_entries')
        .select('*, employees(*)')
        .eq('period_id', p.id)
        .order('created_at')
      if (e) throw e

      const list = business === 'all' ? data : data.filter(r => r.employees?.business === business)
      setEntries(list)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [year, month, cutoff, business])

  useEffect(() => { fetchData() }, [fetchData])

  // ── Inline edit ───────────────────────────────────────────

  function handleEditChange(id, field, value) {
    setRowEdits(r => ({ ...r, [id]: { ...(r[id] ?? {}), [field]: value } }))
  }

  async function handleBlurSave(entry, days, bookings) {
    const emp      = entry.employees
    const gross    = computeGrossPay(emp, days, bookings)
    const contribs = computeContributions(emp, gross, settings, cutoff)
    const govDed   = totalGovEmployee(contribs)
    const liveCA   = caMap[entry.employee_id] || 0
    const net      = computeNetPay(gross, entry.additions, liveCA, entry.other_deductions, govDed)

    setRowSaving(s => ({ ...s, [entry.id]: true }))
    try {
      const { error: e } = await supabase.from('payroll_entries').update({
        days_worked:            Number(days),
        bookings_worked:        Number(bookings),
        gross_pay:              gross,
        sss_employee:           contribs.sssEmp,  sss_employer:        contribs.sssEmpR,
        philhealth_employee:    contribs.phEmp,   philhealth_employer: contribs.phEmpR,
        pagibig_employee:       contribs.pagEmp,  pagibig_employer:    contribs.pagEmpR,
        cash_advance_deduction: liveCA,
        net_pay:                net,
      }).eq('id', entry.id)
      if (e) throw e

      setEntries(prev => prev.map(r => r.id !== entry.id ? r : {
        ...r,
        days_worked: Number(days), bookings_worked: Number(bookings),
        gross_pay: gross, net_pay: net,
        cash_advance_deduction: liveCA,
        sss_employee: contribs.sssEmp, sss_employer: contribs.sssEmpR,
        philhealth_employee: contribs.phEmp, philhealth_employer: contribs.phEmpR,
        pagibig_employee: contribs.pagEmp, pagibig_employer: contribs.pagEmpR,
      }))
      setRowEdits(r => { const n = { ...r }; delete n[entry.id]; return n })
      showToast('Saved')
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setRowSaving(s => { const n = { ...s }; delete n[entry.id]; return n })
    }
  }

  // ── Generate payroll ──────────────────────────────────────

  async function generatePayroll() {
    const bizLabel = business === 'all' ? 'all businesses' : business
    if (!window.confirm(
      `Generate/update payroll for ${MONTHS[month - 1]} ${year} — ${cutoffLabel(cutoff)} (${bizLabel})?\n\n` +
      `Existing unpaid entries will be refreshed. Paid entries are untouched.`
    )) return
    setGenerating(true); setError(null)
    try {
      // 1. Ensure period row exists
      const dates = getCutoffDates(year, month, cutoff)
      let periodId = period?.id
      if (!periodId) {
        const { data: np, error: pErr } = await supabase
          .from('payroll_periods')
          .insert({ year, month, cutoff, start_date: dates.start, end_date: dates.end })
          .select().single()
        if (pErr) throw pErr
        periodId = np.id; setPeriod(np)
      }

      // 2. Active employees for this business
      let q = supabase.from('employees').select('*').eq('status', 'active')
      if (business !== 'all') q = q.eq('business', business)
      const { data: emps, error: eErr } = await q
      if (eErr) throw eErr

      // 3. Existing entries — preserve paid + manual edits on unpaid
      const { data: existingRows } = await supabase
        .from('payroll_entries').select('*').eq('period_id', periodId)
      const existingMap = new Map((existingRows ?? []).map(e => [e.employee_id, e]))

      // 4. Contribution settings
      let settingsRow = settings
      if (!settingsRow) {
        const { data: s } = await supabase
          .from('contribution_settings').select('*').limit(1).maybeSingle()
        settingsRow = s; setSettings(s)
      }

      // 5. Fetch ALL CAs for this period (live — no status filter)
      const { data: allCas } = await supabase
        .from('cash_advances').select('employee_id, amount')
        .eq('deduct_year', year).eq('deduct_month', month).eq('deduct_cutoff', cutoff)
      const casByEmp = {}
      for (const ca of allCas ?? []) {
        casByEmp[ca.employee_id] = (casByEmp[ca.employee_id] || 0) + Number(ca.amount)
      }

      // 6. Build upsert payload — skip paid entries
      const toUpsert = []
      for (const emp of emps) {
        const ex = existingMap.get(emp.id)
        if (ex?.is_paid) continue

        const caAmount       = casByEmp[emp.id] || 0
        const daysWorked     = ex ? Number(ex.days_worked)      : 0
        const bookingsWorked = ex ? Number(ex.bookings_worked)  : 0
        const additions      = ex ? Number(ex.additions)        : 0
        const otherDed       = ex ? Number(ex.other_deductions) : 0

        const gross    = computeGrossPay(emp, daysWorked, bookingsWorked)
        const contribs = computeContributions(emp, gross, settingsRow, cutoff)
        const govDed   = totalGovEmployee(contribs)
        const net      = computeNetPay(gross, additions, caAmount, otherDed, govDed)

        toUpsert.push({
          period_id:              periodId,
          employee_id:            emp.id,
          days_worked:            daysWorked,
          bookings_worked:        bookingsWorked,
          gross_pay:              gross,
          additions,
          addition_notes:         ex?.addition_notes         ?? null,
          cash_advance_deduction: caAmount,
          other_deductions:       otherDed,
          other_deduction_notes:  ex?.other_deduction_notes  ?? null,
          sss_employee:           contribs.sssEmp,
          sss_employer:           contribs.sssEmpR,
          philhealth_employee:    contribs.phEmp,
          philhealth_employer:    contribs.phEmpR,
          pagibig_employee:       contribs.pagEmp,
          pagibig_employer:       contribs.pagEmpR,
          net_pay:                net,
          is_paid:                false,
        })
      }

      if (!toUpsert.length) {
        showToast('No unpaid employees to update.', 'error')
        return
      }

      // 7. Upsert entries
      const { error: uErr } = await supabase
        .from('payroll_entries')
        .upsert(toUpsert, { onConflict: 'period_id,employee_id' })
      if (uErr) throw uErr

      const newCount = toUpsert.filter(e => !existingMap.has(e.employee_id)).length
      const updCount = toUpsert.length - newCount
      showToast(
        newCount && updCount ? `Added ${newCount}, updated ${updCount} entries` :
        newCount             ? `Generated ${newCount} payroll entries` :
                               `Updated ${updCount} payroll entries`
      )
      fetchData()
    } catch (e) {
      setError(e.message)
    } finally {
      setGenerating(false)
    }
  }

  // ── Edit modal ────────────────────────────────────────────

  function openEdit(entry) {
    setEditEntry(entry); setEditEmp(entry.employees)
    setEditForm({
      days_worked:           String(entry.days_worked),
      bookings_worked:       String(entry.bookings_worked),
      additions:             String(entry.additions),
      addition_notes:        entry.addition_notes ?? '',
      other_deductions:      String(entry.other_deductions),
      other_deduction_notes: entry.other_deduction_notes ?? '',
      notes:                 entry.notes ?? '',
    })
    setEditError(''); setEditModal(true)
  }

  const modalGross   = editEmp ? computeGrossPay(editEmp, editForm.days_worked, editForm.bookings_worked) : 0
  const modalContrib = editEmp ? computeContributions(editEmp, modalGross, settings, cutoff) : { sssEmp: 0, sssEmpR: 0, phEmp: 0, phEmpR: 0, pagEmp: 0, pagEmpR: 0 }
  const modalGovDed  = totalGovEmployee(modalContrib)
  const modalEmpCost = totalGovEmployer(modalContrib)
  const modalLiveCA  = caMap[editEntry?.employee_id] || 0
  const modalNet     = computeNetPay(modalGross, editForm.additions, modalLiveCA, editForm.other_deductions, modalGovDed)

  async function saveEdit() {
    setEditSaving(true); setEditError('')
    try {
      const { error: e } = await supabase.from('payroll_entries').update({
        days_worked:            Number(editForm.days_worked),
        bookings_worked:        Number(editForm.bookings_worked),
        gross_pay:              modalGross,
        additions:              Number(editForm.additions),
        addition_notes:         editForm.addition_notes || null,
        other_deductions:       Number(editForm.other_deductions),
        other_deduction_notes:  editForm.other_deduction_notes || null,
        sss_employee:           modalContrib.sssEmp, sss_employer:          modalContrib.sssEmpR,
        philhealth_employee:    modalContrib.phEmp,  philhealth_employer:   modalContrib.phEmpR,
        pagibig_employee:       modalContrib.pagEmp, pagibig_employer:      modalContrib.pagEmpR,
        cash_advance_deduction: modalLiveCA,
        net_pay:                modalNet,
        notes:                  editForm.notes || null,
      }).eq('id', editEntry.id)
      if (e) throw e
      showToast('Entry saved'); setEditModal(false); fetchData()
    } catch (e) {
      setEditError(e.message)
    } finally {
      setEditSaving(false)
    }
  }

  // ── Mark paid ─────────────────────────────────────────────

  function openMarkPaid(entry) {
    setPaidEntry(entry)
    setPaidForm({ payment_method: entry.payment_method ?? 'cash', date_paid: entry.date_paid ?? new Date().toISOString().split('T')[0] })
    setPaidModal(true)
  }

  async function savePaid() {
    setPaidSaving(true)
    try {
      const { error: e } = await supabase.from('payroll_entries')
        .update({ is_paid: true, payment_method: paidForm.payment_method, date_paid: paidForm.date_paid })
        .eq('id', paidEntry.id)
      if (e) throw e
      showToast(`${paidEntry.employees?.name} marked paid`); setPaidModal(false); fetchData()
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setPaidSaving(false)
    }
  }

  async function markUnpaid(entry) {
    if (!window.confirm(`Mark "${entry.employees?.name}" as unpaid?`)) return
    const { error: e } = await supabase.from('payroll_entries')
      .update({ is_paid: false, payment_method: null, date_paid: null }).eq('id', entry.id)
    if (e) { showToast(e.message, 'error'); return }
    showToast('Marked unpaid'); fetchData()
  }

  // ── Totals (live CA) ──────────────────────────────────────

  const totals = entries.reduce((acc, r) => {
    const c      = contribsFromEntry(r)
    const gov    = totalGovEmployee(c)
    const liveCA = caMap[r.employee_id] || 0
    const net    = Number(r.gross_pay) + Number(r.additions) - liveCA - Number(r.other_deductions) - gov
    acc.gross   += Number(r.gross_pay)
    acc.govDed  += gov
    acc.net     += net
    acc.empCost += totalGovEmployer(c)
    acc.paid    += r.is_paid  ? net : 0
    acc.unpaid  += !r.is_paid ? net : 0
    return acc
  }, { gross: 0, govDed: 0, net: 0, empCost: 0, paid: 0, unpaid: 0 })
  totals.totalCost = totals.gross + totals.empCost

  // Live net for mark-paid modal
  const paidLiveCA  = caMap[paidEntry?.employee_id] || 0
  const paidGovDed  = paidEntry ? totalGovEmployee(contribsFromEntry(paidEntry)) : 0
  const paidLiveNet = paidEntry
    ? Number(paidEntry.gross_pay) + Number(paidEntry.additions) - paidLiveCA - Number(paidEntry.other_deductions) - paidGovDed
    : 0

  return (
    <div className="px-4 sm:px-6 py-6 space-y-4 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Payroll</h1>
          <p className="text-xs text-slate-400 mt-0.5">{MONTHS[month - 1]} {year} · {cutoffLabel(cutoff)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchData} className="text-slate-400 hover:text-slate-600 transition-colors p-1.5"><RefreshCw size={14} /></button>
          <Button onClick={generatePayroll} loading={generating} size="sm" variant="amber">
            <Zap size={13} /> Generate
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 p-3 bg-white rounded-xl border border-slate-200">
        {[
          { val: year,     setter: v => setYear(Number(v)),   opts: [2024,2025,2026].map(y => ({ value: y, label: y })) },
          { val: month,    setter: v => setMonth(Number(v)),  opts: MONTHS.map((m,i) => ({ value: i+1, label: m })) },
          { val: cutoff,   setter: v => setCutoff(Number(v)), opts: [{ value:1, label:'1st (1–15)' },{ value:2, label:'2nd (16–End)' }] },
          { val: business, setter: v => setBusiness(v),       opts: [{ value:'all', label:'All Businesses' }, ...BUSINESSES.map(b=>({value:b,label:b}))] },
        ].map(({ val, setter, opts }, i) => (
          <select key={i} value={val} onChange={e => setter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300">
            {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
      </div>

      {/* Summary bar */}
      {entries.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {[
            { label: 'Gross',          val: fmt(totals.gross),      cls: 'text-slate-900' },
            { label: 'Gov Deductions', val: `−${fmt(totals.govDed)}`, cls: 'text-red-500' },
            { label: 'Net Payable',    val: fmt(totals.net),        cls: 'text-emerald-700 font-bold' },
            { label: 'Employer Cost',  val: fmt(totals.empCost),    cls: 'text-violet-600' },
            { label: 'Total Company',  val: fmt(totals.totalCost),  cls: 'text-slate-900 font-bold' },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-slate-200 px-3 py-2.5">
              <p className="text-[10px] text-slate-400 uppercase tracking-wide">{s.label}</p>
              <p className={`text-sm mt-0.5 ${s.cls}`}>{s.val}</p>
            </div>
          ))}
        </div>
      )}

      {loading && <Spinner />}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm text-red-600">{error}</p>
          <button onClick={fetchData} className="text-xs text-red-600 underline">Retry</button>
        </div>
      )}

      {!loading && !error && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {entries.length === 0 ? (
            <EmptyState icon={Receipt} title="No payroll entries"
              description="Click 'Generate' to create entries for this period." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] text-slate-500 uppercase tracking-wide border-b border-slate-100">
                    <th className="px-3 py-2.5 text-left font-semibold sticky left-0 bg-slate-50">Employee</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Days/Bkgs</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Gross</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Gov Ded.</th>
                    <th className="px-3 py-2.5 text-right font-semibold hidden md:table-cell">Other</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Net Pay</th>
                    <th className="px-3 py-2.5 text-right font-semibold hidden lg:table-cell">Employer</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Status</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map(row => (
                    <PayrollRow
                      key={row.id}
                      entry={row}
                      settings={settings}
                      cutoff={cutoff}
                      liveCA={caMap[row.employee_id] || 0}
                      rowEdit={rowEdits[row.id]}
                      saving={!!rowSaving[row.id]}
                      onEditChange={handleEditChange}
                      onBlurSave={handleBlurSave}
                      onEdit={openEdit}
                      onMarkPaid={openMarkPaid}
                      onMarkUnpaid={markUnpaid}
                    />
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t-2 border-slate-200 text-[10px] font-semibold text-slate-600">
                    <td className="px-3 py-2.5 sticky left-0 bg-slate-50">TOTAL</td>
                    <td />
                    <td className="px-3 py-2.5 text-right">{fmt(totals.gross)}</td>
                    <td className="px-3 py-2.5 text-right text-red-500">−{fmt(totals.govDed)}</td>
                    <td className="px-3 py-2.5 hidden md:table-cell" />
                    <td className="px-3 py-2.5 text-right text-emerald-700">{fmt(totals.net)}</td>
                    <td className="px-3 py-2.5 text-right text-violet-500 hidden lg:table-cell">{fmt(totals.empCost)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Edit Modal ── */}
      <Modal isOpen={editModal} onClose={() => setEditModal(false)}
        title={`Edit — ${editEntry?.employees?.name}`} size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setEditModal(false)}>Cancel</Button>
            <Button size="sm" loading={editSaving} onClick={saveEdit}>Save</Button>
          </>
        }
      >
        {editEmp && (
          <div className="space-y-4">
            {editError && <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-600">{editError}</div>}

            {editEmp.pay_type === 'daily' && (
              <Input label="Days Worked" type="number" step="0.5"
                value={editForm.days_worked}
                onChange={e => setEditForm(f => ({ ...f, days_worked: e.target.value }))}
                hint={`₱${editEmp.daily_rate}/day`} />
            )}
            {editEmp.pay_type === 'per_booking' && (
              <Input label="Bookings Worked" type="number"
                value={editForm.bookings_worked}
                onChange={e => setEditForm(f => ({ ...f, bookings_worked: e.target.value }))}
                hint={`₱${editEmp.per_booking_rate}/booking`} />
            )}
            {editEmp.pay_type === 'fixed' && (
              <div className="bg-violet-50 rounded-lg px-3 py-2 text-xs text-violet-700">
                Fixed — gross auto-computed as ₱{Number(editEmp.monthly_salary).toLocaleString()} ÷ 2
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Input label="Additions / Bonus (₱)" type="number"
                value={editForm.additions}
                onChange={e => setEditForm(f => ({ ...f, additions: e.target.value }))} />
              <Input label="Bonus Notes"
                value={editForm.addition_notes}
                onChange={e => setEditForm(f => ({ ...f, addition_notes: e.target.value }))}
                placeholder="e.g. Service charge" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Other Deductions (₱)" type="number"
                value={editForm.other_deductions}
                onChange={e => setEditForm(f => ({ ...f, other_deductions: e.target.value }))} />
              <Input label="Deduction Notes"
                value={editForm.other_deduction_notes}
                onChange={e => setEditForm(f => ({ ...f, other_deduction_notes: e.target.value }))}
                placeholder="e.g. SSS loan" />
            </div>

            <div className="bg-slate-50 rounded-xl p-3.5 text-xs space-y-1.5">
              <p className="font-semibold text-slate-600 mb-2">Computation Preview</p>
              <Row label="Gross Pay" val={fmt(modalGross)} />
              {Number(editForm.additions) > 0 && <Row label="Additions" val={`+${fmt(editForm.additions)}`} cls="text-emerald-600" />}
              {modalLiveCA > 0 && <Row label="Cash Advance" val={`−${fmt(modalLiveCA)}`} cls="text-amber-600" />}
              {Number(editForm.other_deductions) > 0 && <Row label="Other Deductions" val={`−${fmt(editForm.other_deductions)}`} cls="text-red-500" />}

              <div className="border-t border-slate-200 pt-1.5 mt-1 space-y-1">
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">Gov Contributions (Employee)</p>
                {editEmp.has_sss        && <Row label="SSS"        val={`−${fmt(modalContrib.sssEmp)}`} cls="text-red-500" />}
                {editEmp.has_philhealth && <Row label="PhilHealth"  val={`−${fmt(modalContrib.phEmp)}`}  cls="text-red-500" />}
                {editEmp.has_pagibig    && <Row label="Pag-IBIG"    val={`−${fmt(modalContrib.pagEmp)}`} cls="text-red-500" />}
                {!editEmp.has_sss && !editEmp.has_philhealth && !editEmp.has_pagibig && (
                  <p className="text-slate-400 text-xs italic">No gov contributions</p>
                )}
              </div>

              <div className="border-t-2 border-slate-900 pt-1.5 mt-1">
                <Row label="Net Pay" val={fmt(modalNet)} bold />
              </div>

              <div className="border-t border-slate-200 pt-1.5 mt-1 space-y-1">
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">Employer Cost (not deducted)</p>
                {editEmp.has_sss        && <Row label="SSS Employer"        val={fmt(modalContrib.sssEmpR)} cls="text-violet-500" />}
                {editEmp.has_philhealth && <Row label="PhilHealth Employer"  val={fmt(modalContrib.phEmpR)}  cls="text-violet-500" />}
                {editEmp.has_pagibig    && <Row label="Pag-IBIG Employer"    val={fmt(modalContrib.pagEmpR)} cls="text-violet-500" />}
                <Row label="Total Employer" val={fmt(modalEmpCost)} cls="text-violet-700" bold />
              </div>
            </div>

            <Input label="Notes" textarea value={editForm.notes}
              onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Optional remarks…" />
          </div>
        )}
      </Modal>

      {/* ── Mark Paid Modal ── */}
      <Modal isOpen={paidModal} onClose={() => setPaidModal(false)}
        title={`Mark Paid — ${paidEntry?.employees?.name}`} size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setPaidModal(false)}>Cancel</Button>
            <Button size="sm" variant="success" loading={paidSaving} onClick={savePaid}>
              <CheckCircle2 size={13} /> Confirm
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="bg-emerald-50 rounded-xl p-3 text-center">
            <p className="text-xs text-emerald-600">Amount to release</p>
            <p className="font-extrabold text-emerald-800 text-2xl">{fmt(paidLiveNet)}</p>
          </div>
          <Select label="Payment Method" value={paidForm.payment_method}
            onChange={e => setPaidForm(f => ({ ...f, payment_method: e.target.value }))}
            options={[
              { value: 'cash',          label: 'Cash' },
              { value: 'bank_transfer', label: 'Bank Transfer' },
              { value: 'gcash',         label: 'GCash' },
            ]} />
          <Input label="Date Paid" type="date" value={paidForm.date_paid}
            onChange={e => setPaidForm(f => ({ ...f, date_paid: e.target.value }))} />
        </div>
      </Modal>
    </div>
  )
}

function Row({ label, val, cls = 'text-slate-700', bold = false }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{label}</span>
      <span className={`${cls} ${bold ? 'font-bold text-sm' : ''}`}>{val}</span>
    </div>
  )
}
