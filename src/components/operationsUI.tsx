import { LockKeyhole } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function ModuleTabs<T extends string>({ items, selected, onSelect }: {
  items: readonly { id: T; label: string }[]; selected: T; onSelect: (value: T) => void
}) {
  return <nav className="panel chart-tabs module-tabs" aria-label="Seções do módulo">
    {items.map(({ id, label }) => <button type="button" aria-current={selected === id ? 'page' : undefined}
      key={id} onClick={() => onSelect(id)}>{label}</button>)}
  </nav>
}

export function Metric({ label, value, icon: Icon, tone = 'teal', children }: {
  label: string; value: string; icon: LucideIcon; tone?: 'teal' | 'blue' | 'violet' | 'amber' | 'red'; children?: ReactNode
}) {
  return <article className="panel kpi"><div className="kpi-top"><span className={'metric-icon tone-' + tone}>
    <Icon size={18} strokeWidth={1.8} /></span><span>{label}</span></div>
    <strong className="kpi-value numeric">{value}</strong>
    {children && <div className="kpi-detail">{children}</div>}
  </article>
}

export function ReadOnlyNotice({ children }: { children: ReactNode }) {
  return <p className="clinical-readonly"><LockKeyhole size={14} /> {children}</p>
}

export function Feedback({ error, success }: { error?: string; success?: string }) {
  if (error) return <p className="form-error" role="alert">{error}</p>
  return success ? <p className="saved-message" role="status">{success}</p> : null
}
