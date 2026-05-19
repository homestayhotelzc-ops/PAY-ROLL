const map = {
  paid:        { cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200',  label: 'Paid' },
  unpaid:      { cls: 'bg-slate-100 text-slate-600 ring-slate-200',       label: 'Unpaid' },
  pending:     { cls: 'bg-amber-50 text-amber-700 ring-amber-200',        label: 'Pending' },
  deducted:    { cls: 'bg-blue-50 text-blue-700 ring-blue-200',           label: 'Deducted' },
  active:      { cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200',  label: 'Active' },
  inactive:    { cls: 'bg-slate-100 text-slate-500 ring-slate-200',       label: 'Inactive' },
  fixed:       { cls: 'bg-violet-50 text-violet-700 ring-violet-200',     label: 'Fixed' },
  daily:       { cls: 'bg-sky-50 text-sky-700 ring-sky-200',              label: 'Daily' },
  per_booking: { cls: 'bg-orange-50 text-orange-700 ring-orange-200',     label: 'Per Booking' },
}

export default function Badge({ variant, label: customLabel }) {
  const entry = map[variant]
  if (!entry) return null
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ring-1 ${entry.cls}`}>
      {customLabel ?? entry.label}
    </span>
  )
}
