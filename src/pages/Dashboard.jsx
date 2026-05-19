import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { fmt, MONTHS, BUSINESSES, cutoffLabel, currentCutoff } from '../lib/payroll'
import { RefreshCw } from 'lucide-react'
import Badge from '../components/ui/Badge'
import Spinner from '../components/ui/Spinner'

function Stat({ label, value, sub, color = 'white' }) {
  const colors = {
    white:  'bg-white border-slate-200 text-slate-900',
    dark:   'bg-slate-900 border-slate-900 text-white',
    green:  'bg-emerald-500 border-emerald-500 text-white',
    amber:  'bg-amber-50 border-amber-200 text-amber-800',
    violet: 'bg-violet-50 border-violet-200 text-violet-800',
    red:    'bg-red-50 border-red-200 text-red-700',
  }
  const subColors = {
    white: 'text-slate-400', dark: 'text-white/50', green: 'text-white/60',
    amber: 'text-amber-500', violet: 'text-violet-500', red: 'text-red-400',
  }
  return (
    <div className={`rounded-xl border px-4 py-3 ${colors[color]}`}>
      <p className={`text-[10px] font-semibold uppercase tracking-wide mb-1 ${subColors[color]}`}>{label}</p>
      <p className="text-xl font-bold tracking-tight leading-tight">{value}</p>
      {sub && <p className={`text-xs mt-0.5 ${subColors[color]}`}>{sub}</p>}
    </div>
  )
}

export default function Dashboard() {
  const def = currentCutoff()
  const [year, setYear]       = useState(def.year)
  const [month, setMonth]     = useState(def.month)
  const [cutoff, setCutoff]   = useState(def.cutoff)
  const [business, setBusiness] = useState('all')

  const [stats, setStats]     = useState(null)
  const [entries, setEntries] = useState([])
  const [caMap, setCaMap]     = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  const fetchData = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const [{ data: emps, error: eErr }, { data: period }, { data: casForPeriod }] = await Promise.all([
        supabase.from('employees').select('id, business').eq('status', 'active'),
        supabase.from('payroll_periods').select('id')
          .eq('year', year).eq('month', month).eq('cutoff', cutoff).maybeSingle(),
        supabase.from('cash_advances').select('employee_id, amount')
          .eq('deduct_year', year).eq('deduct_month', month).eq('deduct_cutoff', cutoff),
      ])
      if (eErr) throw eErr

      // Build live CA map
      const newCaMap = {}
      for (const ca of casForPeriod ?? []) {
        newCaMap[ca.employee_id] = (newCaMap[ca.employee_id] || 0) + Number(ca.amount)
      }
      setCaMap(newCaMap)

      const filteredEmps = business === 'all' ? emps : emps.filter(e => e.business === business)

      if (!period) {
        setStats({ active: filteredEmps.length, gross: 0, govDed: 0, net: 0, paid: 0, unpaid: 0, empCost: 0, caDeducted: 0, totalCost: 0, paidCount: 0, unpaidCount: 0 })
        setEntries([])
        return
      }

      const { data: rows, error: rErr } = await supabase
        .from('payroll_entries')
        .select('*, employees(name, business, position, pay_type)')
        .eq('period_id', period.id)
        .order('created_at')
      if (rErr) throw rErr

      const list = business === 'all' ? rows : rows.filter(r => r.employees?.business === business)

      // Compute all stats with live CA
      let gross = 0, govDed = 0, empCost = 0, caDeducted = 0, net = 0, paid = 0, unpaid = 0
      let paidCount = 0, unpaidCount = 0
      for (const r of list) {
        const rGovDed  = Number(r.sss_employee) + Number(r.philhealth_employee) + Number(r.pagibig_employee)
        const rEmpCost = Number(r.sss_employer) + Number(r.philhealth_employer) + Number(r.pagibig_employer)
        const rLiveCA  = newCaMap[r.employee_id] || 0
        const rNet     = Number(r.gross_pay) + Number(r.additions) - rLiveCA - Number(r.other_deductions) - rGovDed
        gross      += Number(r.gross_pay)
        govDed     += rGovDed
        empCost    += rEmpCost
        caDeducted += rLiveCA
        net        += rNet
        if (r.is_paid) { paid += rNet; paidCount++ }
        else           { unpaid += rNet; unpaidCount++ }
      }

      setStats({ active: filteredEmps.length, gross, govDed, net, paid, unpaid, empCost, caDeducted, totalCost: gross + empCost, paidCount, unpaidCount })
      setEntries(list)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [year, month, cutoff, business])

  useEffect(() => { fetchData() }, [fetchData])

  return (
    <div className="px-4 sm:px-6 py-6 space-y-5 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-xs text-slate-400 mt-0.5">{MONTHS[month - 1]} {year} · {cutoffLabel(cutoff)}</p>
        </div>
        <button onClick={fetchData} className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-700 transition-colors">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {[
          { val: year,     setter: v => setYear(Number(v)),   opts: [2024,2025,2026].map(y => ({ value: y, label: y })) },
          { val: month,    setter: v => setMonth(Number(v)),  opts: MONTHS.map((m,i) => ({ value: i+1, label: m })) },
          { val: cutoff,   setter: v => setCutoff(Number(v)), opts: [{ value:1,label:'1st (1–15)' },{ value:2,label:'2nd (16–End)' }] },
          { val: business, setter: v => setBusiness(v),       opts: [{ value:'all',label:'All Businesses' },...BUSINESSES.map(b=>({value:b,label:b}))] },
        ].map(({ val, setter, opts }, i) => (
          <select key={i} value={val} onChange={e => setter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-300">
            {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
      </div>

      {loading && <Spinner />}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm text-red-600">{error}</p>
          <button onClick={fetchData} className="text-xs text-red-600 underline">Retry</button>
        </div>
      )}

      {!loading && !error && stats && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            <Stat label="Total Gross Payroll"   value={fmt(stats.gross)}             color="dark" />
            <Stat label="Gov Deductions"         value={`−${fmt(stats.govDed)}`}      sub="Employee SSS + PH + PI"    color="red" />
            <Stat label="CA Deductions"          value={`−${fmt(stats.caDeducted)}`}  sub="Cash advances deducted"    color="amber" />
            <Stat label="Net Payroll Payable"    value={fmt(stats.net)}               sub={`${entries.length} employees`} color="green" />
            <Stat label="Paid"                   value={fmt(stats.paid)}              sub={`${stats.paidCount} employees`} color="white" />
            <Stat label="Unpaid"                 value={fmt(stats.unpaid)}            sub={`${stats.unpaidCount} pending`} color="white" />
            <Stat label="Employer Contributions" value={fmt(stats.empCost)}           sub="SSS + PH + PI (company)"   color="violet" />
            <Stat label="Total Company Cost"     value={fmt(stats.totalCost)}         sub="Gross + Employer Contribs" color="dark" />
          </div>

          {entries.length > 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-semibold text-sm text-slate-800">Payroll Breakdown</h2>
                <span className="text-xs text-slate-400">{entries.length} entries</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] whitespace-nowrap">
                  <thead>
                    <tr className="bg-slate-50 text-[9px] text-slate-500 uppercase tracking-wide border-b border-slate-100">
                      <th className="px-3 py-2 text-left font-semibold sticky left-0 bg-slate-50 min-w-[130px]">Employee</th>
                      <th className="px-3 py-2 text-right font-semibold">Gross</th>
                      <th className="px-3 py-2 text-right font-semibold text-emerald-600">Additions</th>
                      <th className="px-3 py-2 text-right font-semibold text-amber-600">CA Ded.</th>
                      <th className="px-3 py-2 text-right font-semibold text-red-500">SSS Emp</th>
                      <th className="px-3 py-2 text-right font-semibold text-red-500">PhilHealth Emp</th>
                      <th className="px-3 py-2 text-right font-semibold text-red-500">Pag-IBIG Emp</th>
                      <th className="px-3 py-2 text-right font-semibold text-red-400">Other Ded.</th>
                      <th className="px-3 py-2 text-right font-semibold text-emerald-700 min-w-[80px]">Net Pay</th>
                      <th className="px-3 py-2 text-right font-semibold text-violet-500">SSS Co.</th>
                      <th className="px-3 py-2 text-right font-semibold text-violet-500">PH Co.</th>
                      <th className="px-3 py-2 text-right font-semibold text-violet-500">PI Co.</th>
                      <th className="px-3 py-2 text-right font-semibold min-w-[90px]">Total Cost</th>
                      <th className="px-3 py-2 text-center font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entries.map(row => {
                      const empCostRow = Number(row.sss_employer) + Number(row.philhealth_employer) + Number(row.pagibig_employer)
                      const rowGovDed  = Number(row.sss_employee) + Number(row.philhealth_employee) + Number(row.pagibig_employee)
                      const rowLiveCA  = caMap[row.employee_id] || 0
                      const rowLiveNet = Number(row.gross_pay) + Number(row.additions) - rowLiveCA - Number(row.other_deductions) - rowGovDed
                      return (
                        <tr key={row.id} className="hover:bg-slate-50/40 transition-colors">
                          <td className="px-3 py-2 sticky left-0 bg-white hover:bg-slate-50/40">
                            <div className="font-semibold text-slate-800 leading-tight">{row.employees?.name}</div>
                            <div className="text-[9px] text-slate-400 leading-tight">{row.employees?.position}</div>
                          </td>
                          <td className="px-3 py-2 text-right text-slate-700">{fmt(row.gross_pay)}</td>
                          <td className="px-3 py-2 text-right text-emerald-600">
                            {Number(row.additions) > 0 ? `+${fmt(row.additions)}` : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right text-amber-600">
                            {rowLiveCA > 0 ? `−${fmt(rowLiveCA)}` : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right text-red-500">
                            {Number(row.sss_employee) > 0 ? `−${fmt(row.sss_employee)}` : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right text-red-500">
                            {Number(row.philhealth_employee) > 0 ? `−${fmt(row.philhealth_employee)}` : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right text-red-500">
                            {Number(row.pagibig_employee) > 0 ? `−${fmt(row.pagibig_employee)}` : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right text-red-400">
                            {Number(row.other_deductions) > 0 ? `−${fmt(row.other_deductions)}` : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-slate-900">{fmt(rowLiveNet)}</td>
                          <td className="px-3 py-2 text-right text-violet-500">
                            {Number(row.sss_employer) > 0 ? fmt(row.sss_employer) : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right text-violet-500">
                            {Number(row.philhealth_employer) > 0 ? fmt(row.philhealth_employer) : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right text-violet-500">
                            {Number(row.pagibig_employer) > 0 ? fmt(row.pagibig_employer) : <span className="text-slate-300">—</span>}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-slate-800">{fmt(Number(row.gross_pay) + empCostRow)}</td>
                          <td className="px-3 py-2 text-center"><Badge variant={row.is_paid ? 'paid' : 'unpaid'} /></td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t-2 border-slate-200 text-[9px] font-bold text-slate-600 uppercase tracking-wide">
                      <td className="px-3 py-2 sticky left-0 bg-slate-50">TOTAL</td>
                      <td className="px-3 py-2 text-right">{fmt(stats.gross)}</td>
                      <td className="px-3 py-2 text-right text-emerald-600">
                        {fmt(entries.reduce((s, r) => s + Number(r.additions), 0))}
                      </td>
                      <td className="px-3 py-2 text-right text-amber-600">−{fmt(stats.caDeducted)}</td>
                      <td className="px-3 py-2 text-right text-red-500">
                        −{fmt(entries.reduce((s, r) => s + Number(r.sss_employee), 0))}
                      </td>
                      <td className="px-3 py-2 text-right text-red-500">
                        −{fmt(entries.reduce((s, r) => s + Number(r.philhealth_employee), 0))}
                      </td>
                      <td className="px-3 py-2 text-right text-red-500">
                        −{fmt(entries.reduce((s, r) => s + Number(r.pagibig_employee), 0))}
                      </td>
                      <td className="px-3 py-2 text-right text-red-400">
                        −{fmt(entries.reduce((s, r) => s + Number(r.other_deductions), 0))}
                      </td>
                      <td className="px-3 py-2 text-right text-emerald-700">{fmt(stats.net)}</td>
                      <td className="px-3 py-2 text-right text-violet-500">
                        {fmt(entries.reduce((s, r) => s + Number(r.sss_employer), 0))}
                      </td>
                      <td className="px-3 py-2 text-right text-violet-500">
                        {fmt(entries.reduce((s, r) => s + Number(r.philhealth_employer), 0))}
                      </td>
                      <td className="px-3 py-2 text-right text-violet-500">
                        {fmt(entries.reduce((s, r) => s + Number(r.pagibig_employer), 0))}
                      </td>
                      <td className="px-3 py-2 text-right">{fmt(stats.totalCost)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
              <p className="text-sm text-slate-400">No payroll generated for this period yet.</p>
              <p className="text-xs text-slate-300 mt-1">Go to Payroll → Generate to start.</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
