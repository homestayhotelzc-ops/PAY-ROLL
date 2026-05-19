import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'
import {
  BUSINESSES, MONTHS, fmt, fmtDate, cutoffLabel, currentCutoff, PAYMENT_METHOD_LABELS,
} from '../lib/payroll'
import { FileText, Download, Printer, RefreshCw } from 'lucide-react'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Spinner from '../components/ui/Spinner'
import EmptyState from '../components/ui/EmptyState'

export default function Reports() {
  const def = currentCutoff()
  const [year, setYear]       = useState(def.year)
  const [month, setMonth]     = useState(def.month)
  const [cutoff, setCutoff]   = useState(def.cutoff)
  const [business, setBusiness] = useState('all')

  const [entries, setEntries] = useState([])
  const [caMap, setCaMap]     = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  const [slipModal, setSlipModal] = useState(false)
  const [slipEntry, setSlipEntry] = useState(null)
  const slipRef = useRef(null)

  const fetchData = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const [{ data: p }, { data: casForPeriod }] = await Promise.all([
        supabase.from('payroll_periods').select('*')
          .eq('year', year).eq('month', month).eq('cutoff', cutoff).maybeSingle(),
        supabase.from('cash_advances').select('employee_id, amount')
          .eq('deduct_year', year).eq('deduct_month', month).eq('deduct_cutoff', cutoff),
      ])

      // Build live CA map
      const newCaMap = {}
      for (const ca of casForPeriod ?? []) {
        newCaMap[ca.employee_id] = (newCaMap[ca.employee_id] || 0) + Number(ca.amount)
      }
      setCaMap(newCaMap)

      if (!p) { setEntries([]); return }

      const { data, error: e } = await supabase
        .from('payroll_entries')
        .select('*, employees(*)')
        .eq('period_id', p.id).order('created_at')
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

  // ── Export CSV ────────────────────────────────────────────

  function exportCSV() {
    if (!entries.length) return
    const header = [
      'Employee','Business','Position','Pay Type','Employment',
      'Gross Pay','Additions','CA Deduction','Other Deductions',
      'SSS Employee','PhilHealth Employee','Pag-IBIG Employee','Total Gov Ded.',
      'Net Pay',
      'SSS Employer','PhilHealth Employer','Pag-IBIG Employer','Total Employer',
      'Total Company Cost',
      'Status','Payment Method','Date Paid','Notes',
    ]
    const rows = entries.map(r => {
      const govDed  = Number(r.sss_employee) + Number(r.philhealth_employee) + Number(r.pagibig_employee)
      const empCost = Number(r.sss_employer) + Number(r.philhealth_employer) + Number(r.pagibig_employer)
      const liveCA  = caMap[r.employee_id] || 0
      const liveNet = Number(r.gross_pay) + Number(r.additions) - liveCA - Number(r.other_deductions) - govDed
      return [
        r.employees?.name ?? '', r.employees?.business ?? '', r.employees?.position ?? '',
        r.employees?.pay_type ?? '', r.employees?.employment_status ?? '',
        r.gross_pay, r.additions, liveCA, r.other_deductions,
        r.sss_employee, r.philhealth_employee, r.pagibig_employee, govDed,
        liveNet,
        r.sss_employer, r.philhealth_employer, r.pagibig_employer, empCost,
        Number(r.gross_pay) + empCost,
        r.is_paid ? 'Paid' : 'Unpaid',
        r.payment_method ? PAYMENT_METHOD_LABELS[r.payment_method] : '',
        r.date_paid ?? '', r.notes ?? '',
      ]
    })
    const csv  = [header, ...rows].map(row => row.map(v => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url
    a.download = `payroll_${MONTHS[month-1].toLowerCase()}_${year}_cutoff${cutoff}.csv`
    a.click(); URL.revokeObjectURL(url)
  }

  // ── Print payslip ─────────────────────────────────────────

  function openSlip(entry) { setSlipEntry(entry); setSlipModal(true) }

  function printSlip() {
    const content = slipRef.current?.innerHTML
    if (!content) return
    const win = window.open('', '_blank', 'width=680,height=960')
    win.document.write(`<!doctype html><html><head>
      <meta charset="UTF-8"><title>Payslip</title>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
      <style>
        *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact}
        body{font-family:'Inter',sans-serif;background:#fff;color:#1e293b;padding:36px;font-size:12.5px;line-height:1.5}
        .slip{max-width:520px;margin:0 auto}
        .hd{text-align:center;border-bottom:2px solid #0f172a;padding-bottom:16px;margin-bottom:20px}
        .co{font-size:17px;font-weight:700;letter-spacing:-.3px}
        .su{font-size:10px;color:#64748b;margin-top:2px}
        .pb{display:inline-block;margin-top:8px;background:#f1f5f9;border-radius:6px;padding:3px 12px;font-size:10px;font-weight:600;color:#1e293b}
        .ei{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px}
        .en{font-size:14px;font-weight:700}.ep{font-size:10px;color:#64748b;margin-top:2px}
        .sb{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#94a3b8;margin-bottom:6px;margin-top:14px}
        .rw{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #f1f5f9;font-size:12px}
        .rw:last-child{border:none}
        .rl{color:#475569}.rv{font-weight:500}
        .pos{color:#10b981}.neg{color:#ef4444}.amb{color:#f59e0b}.vio{color:#7c3aed}
        .net{display:flex;justify-content:space-between;padding:12px 16px;background:#0f172a;color:#fff;border-radius:10px;margin:14px 0}
        .nl{font-weight:600;font-size:14px}.nv{font-weight:800;font-size:17px}
        .emp-box{background:#f5f3ff;border-radius:8px;padding:10px 14px;margin-top:10px}
        .emp-title{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#7c3aed;margin-bottom:6px}
        .sig{display:flex;justify-content:space-between;gap:32px;margin-top:28px;padding-top:20px;border-top:1px solid #e2e8f0}
        .sl{flex:1;text-align:center}.sl-line{border-top:1px solid #64748b;margin-top:30px;padding-top:5px;font-size:10px;color:#64748b}
        .paid-badge{display:inline-block;padding:2px 10px;border-radius:999px;font-size:9px;font-weight:700;background:#dcfce7;color:#166534}
        .unpaid-badge{display:inline-block;padding:2px 10px;border-radius:999px;font-size:9px;font-weight:700;background:#f1f5f9;color:#475569}
      </style></head><body><div class="slip">${content}</div></body></html>`)
    win.document.close()
    setTimeout(() => { win.focus(); win.print() }, 400)
  }

  // ── Totals ────────────────────────────────────────────────

  const totals = entries.reduce((a, r) => {
    const govDed  = Number(r.sss_employee) + Number(r.philhealth_employee) + Number(r.pagibig_employee)
    const empCost = Number(r.sss_employer) + Number(r.philhealth_employer) + Number(r.pagibig_employer)
    const liveCA  = caMap[r.employee_id] || 0
    const liveNet = Number(r.gross_pay) + Number(r.additions) - liveCA - Number(r.other_deductions) - govDed
    a.gross     += Number(r.gross_pay)
    a.govDed    += govDed
    a.net       += liveNet
    a.empCost   += empCost
    a.totalCost += Number(r.gross_pay) + empCost
    return a
  }, { gross: 0, govDed: 0, net: 0, empCost: 0, totalCost: 0 })

  const slip    = slipEntry
  const slipEmp = slip?.employees
  const slipLiveCA  = caMap[slip?.employee_id] || 0
  const slipGovDed  = slip ? Number(slip.sss_employee) + Number(slip.philhealth_employee) + Number(slip.pagibig_employee) : 0
  const slipLiveNet = slip ? Number(slip.gross_pay) + Number(slip.additions) - slipLiveCA - Number(slip.other_deductions) - slipGovDed : 0

  return (
    <div className="px-4 sm:px-6 py-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Reports &amp; Payslips</h1>
          <p className="text-xs text-slate-400 mt-0.5">{MONTHS[month - 1]} {year} · {cutoffLabel(cutoff)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={fetchData} className="text-slate-400 hover:text-slate-600 p-1.5 transition-colors"><RefreshCw size={14} /></button>
          <Button variant="secondary" size="sm" onClick={exportCSV} disabled={!entries.length}>
            <Download size={13} /> Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {[
          { val: year,     setter: v => setYear(Number(v)),   opts: [2024,2025,2026].map(y=>({value:y,label:y})) },
          { val: month,    setter: v => setMonth(Number(v)),  opts: MONTHS.map((m,i)=>({value:i+1,label:m})) },
          { val: cutoff,   setter: v => setCutoff(Number(v)), opts: [{value:1,label:'1st (1–15)'},{value:2,label:'2nd (16–End)'}] },
          { val: business, setter: v => setBusiness(v),       opts: [{value:'all',label:'All Businesses'},...BUSINESSES.map(b=>({value:b,label:b}))] },
        ].map(({val,setter,opts},i) => (
          <select key={i} value={val} onChange={e => setter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-300">
            {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
      </div>

      {/* Summary */}
      {entries.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { label: 'Gross',          val: fmt(totals.gross),     cls: 'text-slate-900 font-bold' },
            { label: 'Gov Deductions', val: `−${fmt(totals.govDed)}`, cls: 'text-red-500 font-bold' },
            { label: 'Net Payable',    val: fmt(totals.net),       cls: 'text-emerald-700 font-bold' },
            { label: 'Employer Cost',  val: fmt(totals.empCost),   cls: 'text-violet-600 font-bold' },
            { label: 'Total Cost',     val: fmt(totals.totalCost), cls: 'text-slate-900 font-extrabold' },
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
            <EmptyState icon={FileText} title="No payroll data for this period"
              description="Generate payroll first, then view and print payslips here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[10px] text-slate-500 uppercase tracking-wide border-b border-slate-100">
                    <th className="px-4 py-2.5 text-left font-semibold">Employee</th>
                    <th className="px-4 py-2.5 text-right font-semibold hidden sm:table-cell">Gross</th>
                    <th className="px-4 py-2.5 text-right font-semibold hidden sm:table-cell">Gov Ded.</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Net Pay</th>
                    <th className="px-4 py-2.5 text-right font-semibold hidden md:table-cell">Employer</th>
                    <th className="px-4 py-2.5 text-center font-semibold">Status</th>
                    <th className="px-4 py-2.5 text-left font-semibold hidden lg:table-cell">Payment</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map(row => {
                    const govDed  = Number(row.sss_employee) + Number(row.philhealth_employee) + Number(row.pagibig_employee)
                    const empCost = Number(row.sss_employer) + Number(row.philhealth_employer) + Number(row.pagibig_employer)
                    const liveCA  = caMap[row.employee_id] || 0
                    const liveNet = Number(row.gross_pay) + Number(row.additions) - liveCA - Number(row.other_deductions) - govDed
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{row.employees?.name}</div>
                          <div className="text-xs text-slate-400">{row.employees?.position}</div>
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-slate-600 hidden sm:table-cell">{fmt(row.gross_pay)}</td>
                        <td className="px-4 py-3 text-right text-xs text-red-500 hidden sm:table-cell">
                          {govDed > 0 ? `−${fmt(govDed)}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">{fmt(liveNet)}</td>
                        <td className="px-4 py-3 text-right text-xs text-violet-500 hidden md:table-cell">
                          {empCost > 0 ? fmt(empCost) : '—'}
                        </td>
                        <td className="px-4 py-3 text-center"><Badge variant={row.is_paid ? 'paid' : 'unpaid'} /></td>
                        <td className="px-4 py-3 hidden lg:table-cell text-xs text-slate-500">
                          {row.is_paid ? `${PAYMENT_METHOD_LABELS[row.payment_method] ?? ''} · ${fmtDate(row.date_paid)}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => openSlip(row)}
                            className="flex items-center gap-1 ml-auto text-xs text-slate-500 hover:text-slate-900 px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors">
                            <Printer size={11} /> Slip
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Payslip Modal ── */}
      <Modal isOpen={slipModal} onClose={() => setSlipModal(false)} title="Payslip Preview" size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setSlipModal(false)}>Close</Button>
            <Button size="sm" onClick={printSlip}><Printer size={13} /> Print</Button>
          </>
        }
      >
        {slip && slipEmp && (
          <div ref={slipRef}>
            <div className="hd text-center border-b-2 border-slate-900 pb-4 mb-5">
              <div className="co text-base font-bold">{slipEmp.business}</div>
              <div className="su text-xs text-slate-500 mt-0.5">Payroll Slip</div>
              <div className="pb inline-block mt-2 bg-slate-100 rounded-lg px-3 py-1 text-xs font-semibold">
                {MONTHS[month - 1]} {year} · {cutoffLabel(cutoff)}
              </div>
            </div>

            <div className="ei flex justify-between items-start mb-5">
              <div>
                <div className="en text-sm font-bold">{slipEmp.name}</div>
                <div className="ep text-xs text-slate-500 mt-0.5">
                  {slipEmp.position ?? 'Staff'}{slipEmp.department ? ` · ${slipEmp.department}` : ''} · {slipEmp.employment_status ?? 'Regular'}
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${slip.is_paid ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {slip.is_paid ? 'PAID' : 'UNPAID'}
              </span>
            </div>

            <div className="sb text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Earnings</div>
            <div className="space-y-1 mb-3">
              <SlipRow label="Gross / Basic Pay" val={fmt(slip.gross_pay)} />
              {Number(slip.additions) > 0 && (
                <SlipRow label={`Additions${slip.addition_notes ? ` (${slip.addition_notes})` : ''}`} val={`+${fmt(slip.additions)}`} cls="text-emerald-600" />
              )}
            </div>

            <div className="sb text-[9px] font-bold uppercase tracking-wider text-slate-400 mt-3 mb-1.5">Deductions</div>
            <div className="space-y-1 mb-3">
              {slipLiveCA > 0 && (
                <SlipRow label="Cash Advance" val={`−${fmt(slipLiveCA)}`} cls="text-amber-600" />
              )}
              {Number(slip.sss_employee) > 0       && <SlipRow label="SSS (Employee)"        val={`−${fmt(slip.sss_employee)}`}        cls="text-red-500" />}
              {Number(slip.philhealth_employee) > 0 && <SlipRow label="PhilHealth (Employee)" val={`−${fmt(slip.philhealth_employee)}`} cls="text-red-500" />}
              {Number(slip.pagibig_employee) > 0    && <SlipRow label="Pag-IBIG (Employee)"   val={`−${fmt(slip.pagibig_employee)}`}    cls="text-red-500" />}
              {Number(slip.other_deductions) > 0 && (
                <SlipRow label={`Other${slip.other_deduction_notes ? ` (${slip.other_deduction_notes})` : ''}`} val={`−${fmt(slip.other_deductions)}`} cls="text-red-500" />
              )}
            </div>

            <div className="flex items-center justify-between bg-slate-900 text-white rounded-xl px-4 py-3 my-4">
              <span className="font-semibold text-sm">Net Pay</span>
              <span className="font-extrabold text-lg">{fmt(slipLiveNet)}</span>
            </div>

            {(Number(slip.sss_employer) + Number(slip.philhealth_employer) + Number(slip.pagibig_employer)) > 0 && (
              <div className="bg-violet-50 rounded-xl px-4 py-3 mb-4">
                <p className="text-[9px] font-bold uppercase tracking-wider text-violet-500 mb-1.5">Employer Contributions (not deducted)</p>
                {Number(slip.sss_employer) > 0       && <SlipRow label="SSS (Employer)"        val={fmt(slip.sss_employer)}        cls="text-violet-600" />}
                {Number(slip.philhealth_employer) > 0 && <SlipRow label="PhilHealth (Employer)" val={fmt(slip.philhealth_employer)} cls="text-violet-600" />}
                {Number(slip.pagibig_employer) > 0    && <SlipRow label="Pag-IBIG (Employer)"   val={fmt(slip.pagibig_employer)}    cls="text-violet-600" />}
                <SlipRow label="Total Employer Cost"
                  val={fmt(Number(slip.sss_employer) + Number(slip.philhealth_employer) + Number(slip.pagibig_employer))}
                  cls="text-violet-700 font-semibold" />
              </div>
            )}

            {slip.is_paid && (
              <div className="bg-emerald-50 rounded-lg px-3 py-2 text-xs text-emerald-700 mb-4">
                Released via <strong>{PAYMENT_METHOD_LABELS[slip.payment_method] ?? slip.payment_method}</strong> on {fmtDate(slip.date_paid)}
              </div>
            )}

            <div className="grid grid-cols-2 gap-8 mt-8 pt-5 border-t border-slate-200">
              <div className="text-center">
                <div className="border-t border-slate-500 mt-8 pt-2 text-xs text-slate-500">Employee Signature</div>
              </div>
              <div className="text-center">
                <div className="border-t border-slate-500 mt-8 pt-2 text-xs text-slate-500">Owner / Manager</div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

function SlipRow({ label, val, cls = 'text-slate-700' }) {
  return (
    <div className="flex justify-between py-1 border-b border-slate-100 last:border-0 text-xs">
      <span className="text-slate-500">{label}</span>
      <span className={`font-medium ${cls}`}>{val}</span>
    </div>
  )
}
