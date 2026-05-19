import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { showToast } from '../lib/toast'
import { Settings as SettingsIcon, RefreshCw, Info } from 'lucide-react'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Spinner from '../components/ui/Spinner'

function Field({ label, value, onChange, hint, suffix, type = 'number', step = '0.01' }) {
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wide">{label}</label>
      <div className="relative">
        <input
          type={type}
          step={step}
          value={value}
          onChange={onChange}
          className="w-full px-3 py-2 pr-12 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300 transition-all"
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </div>
  )
}

function Section({ title, children, note }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50">
        <h3 className="font-semibold text-sm text-slate-800">{title}</h3>
        {note && <p className="text-xs text-slate-400 mt-0.5">{note}</p>}
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

export default function Settings() {
  const [loading, setLoading]   = useState(true)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState(null)
  const [settingsId, setSettingsId] = useState(null)
  const [form, setForm] = useState({
    philhealth_rate:       '0.0500',
    pagibig_employee_rate: '0.0200',
    pagibig_employer_rate: '0.0200',
    pagibig_salary_cap:    '10000',
  })

  const fetchSettings = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      let { data, error: e } = await supabase
        .from('contribution_settings')
        .select('*')
        .limit(1)
        .maybeSingle()
      if (e) throw e

      if (!data) {
        const { data: created, error: cErr } = await supabase
          .from('contribution_settings')
          .insert({})
          .select()
          .single()
        if (cErr) throw cErr
        data = created
      }

      setSettingsId(data.id)
      setForm({
        philhealth_rate:       String(data.philhealth_rate),
        pagibig_employee_rate: String(data.pagibig_employee_rate),
        pagibig_employer_rate: String(data.pagibig_employer_rate),
        pagibig_salary_cap:    String(data.pagibig_salary_cap),
      })
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchSettings() }, [fetchSettings])

  function set(field, value) { setForm(f => ({ ...f, [field]: value })) }

  async function saveSettings() {
    setSaving(true)
    try {
      const payload = {
        philhealth_rate:       Number(form.philhealth_rate),
        pagibig_employee_rate: Number(form.pagibig_employee_rate),
        pagibig_employer_rate: Number(form.pagibig_employer_rate),
        pagibig_salary_cap:    Number(form.pagibig_salary_cap),
      }
      const { error: e } = await supabase
        .from('contribution_settings')
        .update(payload)
        .eq('id', settingsId)
      if (e) throw e
      showToast('Settings saved')
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  // Live preview helpers
  const phRate    = Number(form.philhealth_rate) || 0
  const pagEmpR   = Number(form.pagibig_employee_rate) || 0
  const pagEmpRer = Number(form.pagibig_employer_rate) || 0
  const cap       = Number(form.pagibig_salary_cap) || 0
  const SAMPLE    = 18000

  const phMonthly    = SAMPLE * phRate
  const pagBase      = Math.min(SAMPLE, cap)
  const pagEmpMonth  = pagBase * pagEmpR
  const pagEmpRMonth = pagBase * pagEmpRer

  const fmtP = (n) => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  return (
    <div className="px-4 sm:px-6 py-6 space-y-5 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Contribution Settings</h1>
          <p className="text-xs text-slate-400 mt-0.5">SSS, PhilHealth &amp; Pag-IBIG rates — applies to all new payroll calculations</p>
        </div>
        <button onClick={fetchSettings} className="text-slate-400 hover:text-slate-600 p-1.5 transition-colors">
          <RefreshCw size={14} />
        </button>
      </div>

      {loading && <Spinner />}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm text-red-600">{error}</p>
          <button onClick={fetchSettings} className="text-xs text-red-600 underline">Retry</button>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* PhilHealth */}
          <Section
            title="PhilHealth"
            note="Total premium rate — split 50/50 between employee and employer"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Total Premium Rate"
                value={form.philhealth_rate}
                onChange={e => set('philhealth_rate', e.target.value)}
                suffix="%×100"
                step="0.0001"
                hint="E.g. 0.05 = 5% total. Employee pays 2.5%, employer pays 2.5%."
              />
              <div className="bg-blue-50 rounded-lg p-3 text-xs space-y-1">
                <p className="font-semibold text-blue-700 mb-1.5">Preview — ₱18,000/mo salary</p>
                <div className="flex justify-between text-blue-600">
                  <span>Monthly total</span><span>{fmtP(phMonthly)}</span>
                </div>
                <div className="flex justify-between text-blue-600">
                  <span>Employee share/month</span><span>{fmtP(phMonthly / 2)}</span>
                </div>
                <div className="flex justify-between text-blue-700 font-semibold border-t border-blue-200 pt-1 mt-1">
                  <span>Employee per cutoff</span><span>{fmtP(phMonthly / 4)}</span>
                </div>
              </div>
            </div>
          </Section>

          {/* SSS */}
          <Section
            title="SSS"
            note="Fixed amounts — deducted on the 2nd cutoff only (16–End of month)"
          >
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-50 rounded-lg p-3.5 space-y-1.5 text-xs">
                <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Employee Deduction</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-slate-900">₱250.00</span>
                  <span className="text-slate-400">/ 2nd cutoff</span>
                </div>
                <p className="text-slate-400">₱0.00 on 1st cutoff</p>
              </div>
              <div className="bg-violet-50 rounded-lg p-3.5 space-y-1.5 text-xs">
                <p className="text-[10px] font-semibold text-violet-500 uppercase tracking-wide mb-2">Employer Contribution</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-violet-800">₱510.00</span>
                  <span className="text-violet-400">/ 2nd cutoff</span>
                </div>
                <p className="text-violet-400">₱0.00 on 1st cutoff</p>
              </div>
            </div>
          </Section>

          {/* Pag-IBIG */}
          <Section
            title="Pag-IBIG (HDMF)"
            note="Employee and employer each contribute a % of salary, capped at the salary cap"
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <Field
                label="Employee Rate"
                value={form.pagibig_employee_rate}
                onChange={e => set('pagibig_employee_rate', e.target.value)}
                suffix="%×100"
                step="0.0001"
                hint="Default: 2% (0.02)"
              />
              <Field
                label="Employer Rate"
                value={form.pagibig_employer_rate}
                onChange={e => set('pagibig_employer_rate', e.target.value)}
                suffix="%×100"
                step="0.0001"
                hint="Default: 2% (0.02)"
              />
              <Field
                label="Salary Cap (₱)"
                value={form.pagibig_salary_cap}
                onChange={e => set('pagibig_salary_cap', e.target.value)}
                hint="Default ₱10,000 base cap"
              />
            </div>
            <div className="mt-4 bg-emerald-50 rounded-lg p-3 text-xs grid grid-cols-2 gap-x-6 gap-y-1">
              <p className="col-span-2 font-semibold text-emerald-700 mb-1">Preview — ₱18,000/mo salary (base capped at {fmtP(pagBase)})</p>
              <div className="flex justify-between text-emerald-600"><span>Employee/month</span><span>{fmtP(pagEmpMonth)}</span></div>
              <div className="flex justify-between text-emerald-700 font-semibold"><span>Employee/cutoff</span><span>{fmtP(pagEmpMonth / 2)}</span></div>
              <div className="flex justify-between text-emerald-600"><span>Employer/month</span><span>{fmtP(pagEmpRMonth)}</span></div>
              <div className="flex justify-between text-emerald-700 font-semibold"><span>Employer/cutoff</span><span>{fmtP(pagEmpRMonth / 2)}</span></div>
            </div>
          </Section>

          {/* Info note */}
          <div className="flex gap-2 bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-700">
            <Info size={14} className="flex-shrink-0 mt-0.5" />
            <p>
              Changing settings here affects <strong>future payroll generation only</strong>.
              Existing payroll entries retain their original computed amounts.
              To apply new rates to an existing entry, re-save it from the Payroll page.
            </p>
          </div>

          {/* Save */}
          <div className="flex justify-end">
            <Button onClick={saveSettings} loading={saving}>
              Save Settings
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
