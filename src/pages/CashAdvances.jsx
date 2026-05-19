import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { BUSINESSES, MONTHS, fmt, fmtDate, currentCutoff } from '../lib/payroll'
import { Plus, RefreshCw, CreditCard, Pencil } from 'lucide-react'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Spinner from '../components/ui/Spinner'
import EmptyState from '../components/ui/EmptyState'

const EMPTY_FORM = {
  employee_id: '',
  date: new Date().toISOString().split('T')[0],
  amount: '',
  reason: '',
  deduct_year:   String(new Date().getFullYear()),
  deduct_month:  String(new Date().getMonth() + 1),
  deduct_cutoff: '1',
  notes: '',
}

export default function CashAdvances() {
  const [advances, setAdvances]     = useState([])
  const [employees, setEmployees]   = useState([])
  const [activeEmps, setActiveEmps] = useState([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState(null)
  const [saving, setSaving]         = useState(false)

  const [empFilter, setEmpFilter] = useState('all')

  const [modal, setModal]         = useState(false)
  const [editId, setEditId]       = useState(null)
  const [form, setForm]           = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [{ data: adv, error: aErr }, { data: emps, error: eErr }] = await Promise.all([
        supabase.from('cash_advances').select('*, employees(name, business)').order('date', { ascending: false }),
        supabase.from('employees').select('id, name, business, status').order('name'),
      ])
      if (aErr) throw aErr
      if (eErr) throw eErr
      setAdvances(adv)
      setEmployees(emps)
      setActiveEmps(emps.filter(e => e.status === 'active'))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const filtered = advances.filter(a => empFilter === 'all' || a.employee_id === empFilter)

  function openAdd() {
    const def = currentCutoff()
    setForm({ ...EMPTY_FORM, deduct_year: String(def.year), deduct_month: String(def.month), deduct_cutoff: String(def.cutoff) })
    setFormError('')
    setEditId(null)
    setModal(true)
  }

  function openEdit(adv) {
    setForm({
      employee_id:   adv.employee_id,
      date:          adv.date,
      amount:        String(adv.amount),
      reason:        adv.reason ?? '',
      deduct_year:   String(adv.deduct_year ?? new Date().getFullYear()),
      deduct_month:  String(adv.deduct_month ?? (new Date().getMonth() + 1)),
      deduct_cutoff: String(adv.deduct_cutoff ?? 1),
      notes:         adv.notes ?? '',
    })
    setFormError('')
    setEditId(adv.id)
    setModal(true)
  }

  function closeModal() {
    setModal(false)
    setEditId(null)
    setForm(EMPTY_FORM)
    setFormError('')
  }

  function set(field, value) { setForm(f => ({ ...f, [field]: value })) }

  async function saveAdvance() {
    if (!form.employee_id) return setFormError('Select an employee.')
    if (!form.amount || Number(form.amount) <= 0) return setFormError('Enter a valid amount.')
    setSaving(true)
    setFormError('')
    try {
      const payload = {
        employee_id:   form.employee_id,
        date:          form.date,
        amount:        Number(form.amount),
        reason:        form.reason || null,
        deduct_year:   Number(form.deduct_year),
        deduct_month:  Number(form.deduct_month),
        deduct_cutoff: Number(form.deduct_cutoff),
        notes:         form.notes || null,
      }
      if (editId) {
        const { error: e } = await supabase.from('cash_advances').update(payload).eq('id', editId)
        if (e) throw e
      } else {
        const { error: e } = await supabase.from('cash_advances').insert(payload)
        if (e) throw e
      }
      closeModal()
      fetchData()
    } catch (e) {
      setFormError(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteAdvance(adv) {
    if (!window.confirm(`Delete this cash advance for ${adv.employees?.name}?`)) return
    await supabase.from('cash_advances').delete().eq('id', adv.id)
    fetchData()
  }

  const empOpts = [
    { value: 'all', label: 'All Employees' },
    ...employees
      .filter(e => advances.some(a => a.employee_id === e.id))
      .map(e => ({ value: e.id, label: `${e.name}${e.status === 'inactive' ? ' (archived)' : ''}` })),
  ]
  const empSelectOpts = [
    { value: '', label: 'Select employee…', disabled: true },
    ...activeEmps.map(e => ({ value: e.id, label: `${e.name} (${e.business})` })),
  ]
  const monthOpts  = MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))
  const yearOpts   = [2024, 2025, 2026].map(y => ({ value: String(y), label: String(y) }))
  const cutoffOpts = [{ value: '1', label: '1st (1–15)' }, { value: '2', label: '2nd (16–End)' }]

  return (
    <div className="px-4 sm:px-6 py-6 space-y-4 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Cash Advances</h1>
        <Button onClick={openAdd} size="sm"><Plus size={14} /> New Advance</Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <select value={empFilter} onChange={e => setEmpFilter(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-300">
          {empOpts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button onClick={fetchData} className="text-slate-400 hover:text-slate-600 transition-colors p-1.5">
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Summary */}
      {advances.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5">
            <p className="text-xs text-slate-400">Total Advances</p>
            <p className="font-bold text-slate-900 text-sm">{fmt(advances.reduce((s, a) => s + Number(a.amount), 0))}</p>
          </div>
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
          {filtered.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No cash advances"
              description="Record a cash advance and assign which payroll cutoff to deduct from."
              action={<Button size="sm" onClick={openAdd}><Plus size={13} /> New Advance</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs text-slate-500 uppercase tracking-wide border-b border-slate-100">
                    <th className="px-4 py-2.5 text-left font-semibold">Employee</th>
                    <th className="px-4 py-2.5 text-left font-semibold hidden sm:table-cell">Date</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                    <th className="px-4 py-2.5 text-left font-semibold hidden md:table-cell">Reason</th>
                    <th className="px-4 py-2.5 text-left font-semibold hidden lg:table-cell">Deduct From</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map(row => (
                    <tr key={row.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{row.employees?.name}</div>
                        <div className="text-xs text-slate-400 hidden sm:block">{row.employees?.business}</div>
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell text-slate-600 text-xs">{fmtDate(row.date)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">{fmt(row.amount)}</td>
                      <td className="px-4 py-3 hidden md:table-cell text-xs text-slate-500">{row.reason ?? '—'}</td>
                      <td className="px-4 py-3 hidden lg:table-cell text-xs text-slate-500">
                        {row.deduct_month
                          ? `${MONTHS[row.deduct_month - 1]} ${row.deduct_year} · ${row.deduct_cutoff === 1 ? '1st' : '2nd'} cutoff`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => openEdit(row)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="Edit">
                            <Pencil size={13} />
                          </button>
                          <button onClick={() => deleteAdvance(row)}
                            className="px-2 py-1 text-xs text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-4 py-2.5 border-t border-slate-100 text-xs text-slate-400">
                {filtered.length} records
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={modal}
        onClose={closeModal}
        title={editId ? 'Edit Cash Advance' : 'New Cash Advance'}
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={closeModal}>Cancel</Button>
            <Button size="sm" loading={saving} onClick={saveAdvance}>Save</Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-600">{formError}</div>
          )}
          <Select
            label="Employee *"
            value={form.employee_id}
            onChange={e => set('employee_id', e.target.value)}
            options={empSelectOpts}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Date *" type="date" value={form.date} onChange={e => set('date', e.target.value)} />
            <Input label="Amount (₱) *" type="number" value={form.amount} onChange={e => set('amount', e.target.value)} placeholder="0.00" />
          </div>
          <Input label="Reason" value={form.reason} onChange={e => set('reason', e.target.value)} placeholder="e.g. Medical, Personal" />

          <div className="border-t border-slate-100 pt-4">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-3">Deduct From Payroll</p>
            <div className="grid grid-cols-3 gap-2">
              <Select label="Year"   value={form.deduct_year}   onChange={e => set('deduct_year', e.target.value)}   options={yearOpts} />
              <Select label="Month"  value={form.deduct_month}  onChange={e => set('deduct_month', e.target.value)}  options={monthOpts} />
              <Select label="Cutoff" value={form.deduct_cutoff} onChange={e => set('deduct_cutoff', e.target.value)} options={cutoffOpts} />
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              This advance will be automatically deducted from payroll for the selected period.
            </p>
          </div>

          <Input label="Notes" textarea value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional notes…" />
        </div>
      </Modal>
    </div>
  )
}
