export default function Input({ label, error, hint, className = '', textarea = false, ...props }) {
  const base = `
    w-full px-3 py-2 text-sm bg-white border rounded-lg text-slate-800
    placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300
    focus:border-transparent transition-all
    ${error ? 'border-red-300 focus:ring-red-200' : 'border-slate-200'}
    ${className}
  `

  return (
    <div className="space-y-1">
      {label && (
        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
          {label}
        </label>
      )}
      {textarea
        ? <textarea className={`${base} resize-none`} rows={3} {...props} />
        : <input className={base} {...props} />
      }
      {hint && !error && <p className="text-xs text-slate-400">{hint}</p>}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}
