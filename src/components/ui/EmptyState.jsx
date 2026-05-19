export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center">
          <Icon size={22} className="text-slate-400" />
        </div>
      )}
      <div>
        <p className="font-medium text-slate-700 text-sm">{title}</p>
        {description && <p className="text-xs text-slate-400 mt-0.5 max-w-xs mx-auto">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}
