import { useState, useEffect } from 'react'
import { CheckCircle2, XCircle, X } from 'lucide-react'

export default function Toast() {
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    const handler = (e) => {
      const id = Date.now() + Math.random()
      setToasts(t => [...t, { id, ...e.detail }])
      setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200)
    }
    window.addEventListener('payroll:toast', handler)
    return () => window.removeEventListener('payroll:toast', handler)
  }, [])

  if (!toasts.length) return null

  return (
    <div className="fixed bottom-5 right-5 z-[200] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`
            flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium
            pointer-events-auto animate-in slide-in-from-bottom-2 duration-200
            ${t.type === 'error'
              ? 'bg-red-600 text-white'
              : 'bg-slate-900 text-white'
            }
          `}
        >
          {t.type === 'error'
            ? <XCircle size={15} className="flex-shrink-0" />
            : <CheckCircle2 size={15} className="flex-shrink-0 text-emerald-400" />
          }
          {t.message}
        </div>
      ))}
    </div>
  )
}
