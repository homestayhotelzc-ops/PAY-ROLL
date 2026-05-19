import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { BUSINESSES, PAY_TYPE_LABELS, EMPLOYMENT_STATUS_LABELS } from '../lib/payroll'
import { showToast } from '../lib/toast'
import { Plus, Search, Pencil, Archive, RefreshCw, Users, Trash2, RotateCcw } from 'lucide-react'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Badge from '../components/ui/Badge'
import Spinner from '../components/ui/Spinner'
import EmptyState from '../components/ui/EmptyState'

const EMPTY_FORM = {
  name: '', business: BUSINESSES[0], department: '', position: '',
  pay_type: 'fixed', monthly_salary: '', daily_rate: '', per_booking_rate: '',
  employment_status: 'regular',
  has_sss: true, has_philhealth: true, has_pagibig: true,
  status: 'active', notes: '',
}

function benefitsForStatus(status) {
  const on = status === 'regular'
  return { has_sss: on, has_philhealth: on, has_pagibig: on }
}

function BenefitBadges({ emp }) {
  const list = [
    emp.has_sss        && { label: 'SSS', cls: 'bg-blue-50 text-blue-700' },
    emp.has_philhealth && { label: 'PhilHealth', cls: 'bg-emerald-50 text-emerald-700' },
    emp.has_pagibig    && { label: 'Pag-IBIG', cls: 'bg-violet-50 text-violet-700' },
  ].filter(Boolean)
  if (!list.length) return <span className="text-[10px] text-slate-300 italic">None</span>
  return (
    <div className="flex flex-wrap gap-0.5">
      {list.map(b => (
        <span key={b.label} className={`text-[9px] font-semibold px-1.5 py-0.5 rounded ${b.cls}`}>{b.label}</span>
      ))}
    </div>
  )
}

const empStatusColors = {
  regular:      'bg-emerald-50 text-emerald-700',
  probationary: 'bg-amber-50 text-amber-700',
  contractual:  'bg-slate-100 text-slate-600',
}

export default function Employees() {
  const [employees, setEmployees] = useState([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState(null)
  const [saving, setSaving]       = useState(false)

  const [search, setSearch]       = useState('')
  const [bizFilter, setBizFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('active')

  const [modal, setModal]     = useState(null) // 'add' | 'edit' | null
  const [form, setForm]       = useState(EMPTY_FORM)
  const [formErr, setFormErr] = useState('')
  const [editId, setEditId]   = useState(null)

  // Delete modal
  const [deleteModal,    setDeleteModal]    = useState(false)
  const [deleteTarget,   setDeleteTarget]   = useState(null)
  const [deleteBlocked,  setDeleteBlocked]  = useState(false)
  const [deleteChecking, setDeleteChecking] = useState(false)

  const fetchEmployees = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const { data, error: e } = await supabase.from('employees').select('*').order('name')
      if (e) throw e
      setEmployees(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchEmployees() }, [fetchEmployees])

  const filtered = employees.filter(emp => {
    const q = search.toLowerCase()
    return (
      (emp.name.toLowerCase().includes(q) || (emp.position ?? '').toLowerCase().includes(q)) &&
      (bizFilter === 'all' || emp.business === bizFilter) &&
      (statusFilter === 'all' || emp.status === statusFilter)
    )
  })

  // ── Form helpers ──────────────────────────────────────────

  function openAdd() {
    setForm(EMPTY_FORM); setFormErr(''); setEditId(null); setModal('add')
  }

  function openEdit(emp) {
    setForm({
      name:              emp.name,
      business:          emp.business,
      department:        emp.department ?? '',
      position:          emp.position ?? '',
      pay_type:          emp.pay_type,
      monthly_salary:    emp.monthly_salary ?? '',
      daily_rate:        emp.daily_rate ?? '',
      per_booking_rate:  emp.per_booking_rate ?? '',
      employment_status: emp.employment_status ?? 'regular',
      has_sss:           emp.has_sss ?? true,
      has_philhealth:    emp.has_philhealth ?? true,
      has_pagibig:       emp.has_pagibig ?? true,
      status:            emp.status,
      notes:             emp.notes ?? '',
    })
    setFormErr(''); setEditId(emp.id); setModal('edit')
  }

  function closeModal() {
    setModal(null); setForm(EMPTY_FORM); setFormErr(''); setEditId(null)
  }

  function set(field, value) { setForm(f => ({ ...f, [field]: value })) }

  function handleStatusChange(val) {
    setForm(f => ({ ...f, employment_status: val, ...benefitsForStatus(val) }))
  }

  async function saveEmployee() {
    if (!form.name.trim()) return setFormErr('Name is required.')
    if (!form.business)    return setFormErr('Business is required.')
    setSaving(true); setFormErr('')
    try {
      const payload = {
        name:              form.name.trim(),
        business:          form.business,
        department:        form.department.trim() || null,
        position:          form.position.trim() || null,
        pay_type:          form.pay_type,
        monthly_salary:    Number(form.monthly_salary)   || 0,
        daily_rate:        Number(form.daily_rate)       || 0,
        per_booking_rate:  Number(form.per_booking_rate) || 0,
        employment_status: form.employment_status,
        has_sss:           form.has_sss,
        has_philhealth:    form.has_philhealth,
        has_pagibig:       form.has_pagibig,
        status:            form.status,
        notes:             form.notes.trim() || null,
      }
      if (modal === 'add') {
        const { error: e } = await supabase.from('employees').insert(payload)
        if (e) throw e
        showToast('Employee added')
      } else {
        const { error: e } = await supabase.from('employees').update(payload).eq('id', editId)
        if (e) throw e
        showToast('Employee updated')
      }
      closeModal(); fetchEmployees()
    } catch (e) {
      setFormErr(e.message)
    } finally {
      setSaving(false)
    }
  }

  // ── Archive / Reactivate ──────────────────────────────────

  async function toggleArchive(emp) {
    const next    = emp.status === 'active' ? 'inactive' : 'active'
    const label   = next === 'inactive' ? 'Archive' : 'Re-activate'
    if (!window.confirm(`${label} "${emp.name}"?`)) return
    const { error: e } = await supabase.from('employees').update({ status: next }).eq('id', emp.id)
    if (e) { showToast(e.message, 'error'); return }
    showToast(next === 'inactive' ? 'Employee archived' : 'Employee re-activated')
    fetchEmployees()
  }

  // ── Delete (with history check) ───────────────────────────

  async function openDelete(emp) {
    setDeleteTarget(emp)
    setDeleteBlocked(false)
    setDeleteChecking(true)
    setDeleteModal(true)
    try {
      const [{ count: peCount }, { count: caCount }] = await Promise.all([
        supabase.from('payroll_entries').select('id', { count: 'exact', head: true }).eq('employee_id', emp.id),
        supabase.from('cash_advances').select('id', { count: 'exact', head: true }).eq('employee_id', emp.id),
      ])
      setDeleteBlocked((peCount ?? 0) > 0 || (caCount ?? 0) > 0)
    } catch {
      setDeleteBlocked(true) // safe default — never allow delete on error
    } finally {
      setDeleteChecking(false)
    }
  }

  function closeDeleteModal() {
    setDeleteModal(false); setDeleteTarget(null); setDeleteBlocked(false)
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    if (deleteBlocked) {
      // History exists — archive instead
      const { error: e } = await supabase.from('employees').update({ status: 'inactive' }).eq('id', deleteTarget.id)
      if (e) { showToast(e.message, 'error'); return }
      showToast('Employee archived — history preserved')
    } else {
      const { error: e } = await supabase.from('employees').delete().eq('id', deleteTarget.id)
      if (e) { showToast(e.message, 'error'); return }
      showToast('Employee permanently deleted')
    }
    closeDeleteModal(); fetchEmployees()
  }

  // ── Options ───────────────────────────────────────────────

  const bizOpts = [
    { value: 'all', label: 'All Businesses' },
    ...BUSINESSES.map(b => ({ value: b, label: b })),
  ]
  const payTypeOpts = [
    { value: 'fixed',       label: 'Fixed Monthly' },
    { value: 'daily',       label: 'Daily Rate' },
    { value: 'per_booking', label: 'Per Booking' },
  ]
  const empStatusOpts = [
    { value: 'regular',      label: 'Regular' },
    { value: 'probationary', label: 'Probationary' },
    { value: 'contractual',  label: 'Contractual' },
  ]

  const activeCount   = employees.filter(e => e.status === 'active').length
  const inactiveCount = employees.filter(e => e.status === 'inactive').length

  return (
    <div className="px-4 sm:px-6 py-6 space-y-4 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Employees</h1>
          <p className="text-xs text-slate-400 mt-0.5">{activeCount} active · {inactiveCount} archived</p>
        </div>
        <Button onClick={openAdd} size="sm"><Plus size={14} /> Add Employee</Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search name or position…"
            className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-300"
          />
        </div>
        <select value={bizFilter} onChange={e => setBizFilter(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-300">
          {bizOpts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {/* Status filter — styled as pill tabs */}
        <div className="flex rounded-lg border border-slate-200 bg-white overflow-hidden text-sm">
          {[
            { value: 'active',   label: 'Active' },
            { value: 'inactive', label: 'Archived' },
            { value: 'all',      label: 'All' },
          ].map(opt => (
            <button
              key={opt.value}
              onClick={() => setStatusFilter(opt.value)}
              className={`px-3 py-1.5 transition-colors ${
                statusFilter === opt.value
                  ? 'bg-slate-900 text-white font-semibold'
                  : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <button onClick={fetchEmployees} className="text-slate-400 hover:text-slate-600 transition-colors p-1.5">
          <RefreshCw size={14} />
        </button>
      </div>

      {loading && <Spinner />}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm text-red-600">{error}</p>
          <button onClick={fetchEmployees} className="text-xs text-red-600 underline">Retry</button>
        </div>
      )}

      {!loading && !error && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState icon={Users} title="No employees found"
              description={statusFilter === 'inactive' ? 'No archived employees.' : 'Add your first employee to get started.'}
              action={statusFilter !== 'inactive' && <Button size="sm" onClick={openAdd}><Plus size={13} /> Add Employee</Button>} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] text-slate-500 uppercase tracking-wide border-b border-slate-100">
                    <th className="px-3 py-2.5 text-left font-semibold">Name</th>
                    <th className="px-3 py-2.5 text-left font-semibold hidden lg:table-cell">Business</th>
                    <th className="px-3 py-2.5 text-left font-semibold hidden sm:table-cell">Position</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Pay</th>
                    <th className="px-3 py-2.5 text-right font-semibold hidden sm:table-cell">Rate</th>
                    <th className="px-3 py-2.5 text-left font-semibold hidden md:table-cell">Employment</th>
                    <th className="px-3 py-2.5 text-left font-semibold hidden md:table-cell">Benefits</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Status</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map(emp => (
                    <tr key={emp.id}
                      className={`hover:bg-slate-50/50 transition-colors ${emp.status === 'inactive' ? 'opacity-60' : ''}`}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 leading-tight">{emp.name}</div>
                        {emp.department && <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{emp.department}</div>}
                      </td>
                      <td className="px-3 py-2.5 hidden lg:table-cell text-slate-500 leading-tight">{emp.business}</td>
                      <td className="px-3 py-2.5 hidden sm:table-cell text-slate-600">{emp.position ?? '—'}</td>
                      <td className="px-3 py-2.5"><Badge variant={emp.pay_type} /></td>
                      <td className="px-3 py-2.5 text-right hidden sm:table-cell text-slate-700 font-medium">
                        {emp.pay_type === 'fixed'       && `₱${Number(emp.monthly_salary).toLocaleString()}/mo`}
                        {emp.pay_type === 'daily'       && `₱${Number(emp.daily_rate).toLocaleString()}/day`}
                        {emp.pay_type === 'per_booking' && `₱${Number(emp.per_booking_rate).toLocaleString()}/bkg`}
                      </td>
                      <td className="px-3 py-2.5 hidden md:table-cell">
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${empStatusColors[emp.employment_status] ?? ''}`}>
                          {EMPLOYMENT_STATUS_LABELS[emp.employment_status] ?? emp.employment_status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 hidden md:table-cell">
                        <BenefitBadges emp={emp} />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <Badge variant={emp.status} />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-0.5">
                          <button onClick={() => openEdit(emp)} title="Edit"
                            className="p-1.5 rounded-lg text-slate-300 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                            <Pencil size={12} />
                          </button>
                          <button
                            onClick={() => toggleArchive(emp)}
                            title={emp.status === 'active' ? 'Archive' : 'Re-activate'}
                            className={`p-1.5 rounded-lg transition-colors ${
                              emp.status === 'active'
                                ? 'text-slate-300 hover:text-amber-600 hover:bg-amber-50'
                                : 'text-slate-300 hover:text-emerald-600 hover:bg-emerald-50'
                            }`}>
                            {emp.status === 'active' ? <Archive size={12} /> : <RotateCcw size={12} />}
                          </button>
                          <button onClick={() => openDelete(emp)} title="Delete"
                            className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 transition-colors">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-3 py-2 border-t border-slate-100 text-[10px] text-slate-400">
                {filtered.length} of {employees.length} employees shown
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Add / Edit Modal ── */}
      <Modal
        isOpen={modal === 'add' || modal === 'edit'}
        onClose={closeModal}
        title={modal === 'add' ? 'Add Employee' : 'Edit Employee'}
        size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={closeModal}>Cancel</Button>
            <Button size="sm" loading={saving} onClick={saveEmployee}>
              {modal === 'add' ? 'Add Employee' : 'Save Changes'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formErr && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-600">{formErr}</div>
          )}

          <Input label="Full Name *" value={form.name}
            onChange={e => set('name', e.target.value)} placeholder="e.g. Maria Santos" />

          <div className="grid grid-cols-2 gap-3">
            <Select label="Business *" value={form.business} onChange={e => set('business', e.target.value)}
              options={BUSINESSES.map(b => ({ value: b, label: b }))} />
            <Select label="Pay Type *" value={form.pay_type} onChange={e => set('pay_type', e.target.value)}
              options={payTypeOpts} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Department" value={form.department}
              onChange={e => set('department', e.target.value)} placeholder="e.g. Front Desk" />
            <Input label="Position" value={form.position}
              onChange={e => set('position', e.target.value)} placeholder="e.g. Receptionist" />
          </div>

          {form.pay_type === 'fixed' && (
            <Input label="Monthly Salary (₱)" type="number" value={form.monthly_salary}
              onChange={e => set('monthly_salary', e.target.value)} placeholder="0.00"
              hint="Gross per cutoff = monthly ÷ 2" />
          )}
          {form.pay_type === 'daily' && (
            <Input label="Daily Rate (₱)" type="number" value={form.daily_rate}
              onChange={e => set('daily_rate', e.target.value)} placeholder="0.00" />
          )}
          {form.pay_type === 'per_booking' && (
            <Input label="Per Booking Rate (₱)" type="number" value={form.per_booking_rate}
              onChange={e => set('per_booking_rate', e.target.value)} placeholder="0.00" />
          )}

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <Select label="Employment Status" value={form.employment_status}
              onChange={e => handleStatusChange(e.target.value)} options={empStatusOpts} />

            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
                Gov Benefits (deducted from pay)
              </p>
              <div className="flex gap-4">
                {[
                  { key: 'has_sss',        label: 'SSS' },
                  { key: 'has_philhealth', label: 'PhilHealth' },
                  { key: 'has_pagibig',    label: 'Pag-IBIG' },
                ].map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer group">
                    <input type="checkbox" checked={form[key]}
                      onChange={e => set(key, e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-300" />
                    <span className="text-sm text-slate-700 group-hover:text-slate-900">{label}</span>
                  </label>
                ))}
              </div>
              {form.employment_status !== 'regular' && (form.has_sss || form.has_philhealth || form.has_pagibig) && (
                <p className="text-xs text-amber-600 mt-1.5">
                  ⚠ Benefits enabled for a {form.employment_status} employee — verify this is correct.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Status" value={form.status} onChange={e => set('status', e.target.value)}
              options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Archived' }]} />
          </div>

          <Input label="Notes" textarea value={form.notes}
            onChange={e => set('notes', e.target.value)} placeholder="Optional notes…" />
        </div>
      </Modal>

      {/* ── Delete / Archive Modal ── */}
      <Modal
        isOpen={deleteModal}
        onClose={closeDeleteModal}
        title="Remove Employee"
        size="sm"
        footer={
          deleteChecking ? undefined : (
            <>
              <Button variant="secondary" size="sm" onClick={closeDeleteModal}>Cancel</Button>
              {deleteBlocked ? (
                <Button variant="amber" size="sm" onClick={confirmDelete}>
                  <Archive size={13} /> Archive Instead
                </Button>
              ) : (
                <Button variant="danger" size="sm" onClick={confirmDelete}>
                  <Trash2 size={13} /> Delete Permanently
                </Button>
              )}
            </>
          )
        }
      >
        {deleteChecking ? (
          <div className="py-6"><Spinner /></div>
        ) : deleteBlocked ? (
          <div className="space-y-3">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-sm font-semibold text-amber-800 mb-1">
                {deleteTarget?.name} has payroll or cash advance history.
              </p>
              <p className="text-xs text-amber-700 leading-relaxed">
                Employees with history cannot be permanently deleted. Archiving keeps all their
                records intact but removes them from future payroll.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-700">
              Permanently delete <strong>{deleteTarget?.name}</strong>?
            </p>
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-600 leading-relaxed">
              This action cannot be undone. The employee record will be permanently removed.
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
