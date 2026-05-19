export default function Select({ label, error, options = [], className = '', ...props }) {
  return (
    <div className="space-y-1">
      {label && (
        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
          {label}
        </label>
      )}
      <select
        className={`
          w-full px-3 py-2 text-sm bg-white border rounded-lg text-slate-800
          focus:outline-none focus:ring-2 focus:ring-slate-300 focus:border-transparent
          transition-all cursor-pointer
          ${error ? 'border-red-300' : 'border-slate-200'}
          ${className}
        `}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}
