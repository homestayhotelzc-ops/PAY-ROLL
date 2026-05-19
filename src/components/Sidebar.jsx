import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Users, Receipt, CreditCard, FileText, Settings, X, Hotel } from 'lucide-react'

const navItems = [
  { to: '/dashboard',     icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/employees',     icon: Users,           label: 'Employees' },
  { to: '/payroll',       icon: Receipt,         label: 'Payroll' },
  { to: '/cash-advances', icon: CreditCard,      label: 'Cash Advances' },
  { to: '/reports',       icon: FileText,        label: 'Reports' },
]

export default function Sidebar({ onClose }) {
  return (
    <div className="flex flex-col h-full bg-slate-900 select-none">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-500 flex items-center justify-center flex-shrink-0">
            <Hotel size={15} className="text-white" />
          </div>
          <div>
            <div className="font-semibold text-white text-sm leading-tight">Payroll Manager</div>
            <div className="text-[11px] text-slate-400 leading-tight mt-0.5">HSH &amp; Resthouse ZC</div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden p-1 rounded text-slate-500 hover:text-white transition-colors"
        >
          <X size={15} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-white/10 text-white border-l-[3px] border-amber-400 pl-[9px]'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`
            }
          >
            <Icon size={16} className="flex-shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Settings at bottom */}
      <div className="px-3 pb-4 border-t border-white/10 pt-3">
        <NavLink
          to="/settings"
          onClick={onClose}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
              isActive
                ? 'bg-white/10 text-white border-l-[3px] border-amber-400 pl-[9px]'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`
          }
        >
          <Settings size={16} className="flex-shrink-0" />
          Settings
        </NavLink>
        <p className="text-[11px] text-slate-600 px-3 mt-3">Owner use only · v1.1</p>
      </div>
    </div>
  )
}
