import {
  CalendarDays, ChartNoAxesCombined, ChevronsUpDown, ClipboardList, LayoutDashboard,
  Package, Settings, UsersRound, Wallet, X,
} from 'lucide-react'
import type { AccessRole, Dentist } from '../types/dental'

export const navigation = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'dentist', 'reception'] },
  { id: 'agenda', label: 'Agenda', icon: CalendarDays, roles: ['admin', 'dentist', 'reception'] },
  { id: 'patients', label: 'Pacientes', icon: UsersRound, roles: ['admin', 'dentist', 'reception'] },
  { id: 'crm', label: 'CRM & Orçamentos', icon: ChartNoAxesCombined, roles: ['admin', 'dentist', 'reception'] },
  { id: 'finance', label: 'Financeiro', icon: Wallet, roles: ['admin', 'dentist', 'reception'] },
  { id: 'inventory', label: 'Estoque', icon: Package, roles: ['admin', 'dentist', 'reception'] },
  { id: 'settings', label: 'Configurações', icon: Settings, roles: ['admin', 'dentist', 'reception'] },
] as const

export type View = (typeof navigation)[number]['id']

export function canNavigate(view: View, role: AccessRole): boolean {
  const roles: readonly AccessRole[] = navigation.find((item) => item.id === view)?.roles ?? []
  return roles.includes(role)
}

interface SidebarProps {
  view: View
  role: AccessRole
  clinicName: string
  dentists: Dentist[]
  dentistId: string | undefined
  appointmentsToday: number
  lowStock: number
  open: boolean
  onNavigate: (view: View) => void
  onRoleChange: (role: AccessRole) => void
  onDentistChange: (id: string) => void
  onClose: () => void
}

export function Sidebar({ view, role, clinicName, dentists, dentistId, appointmentsToday, lowStock, open, onNavigate,
  onRoleChange, onDentistChange, onClose }: SidebarProps) {
  return <>
    {open && <button type="button" className="mobile-overlay" aria-label="Fechar menu" onClick={onClose} />}
    <aside className={'sidebar' + (open ? ' sidebar-open' : '')} id="sidebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none"><path d="M12 5.2c-2.3-1.2-5.6-1.4-7 1.2-1.2 2.1-.5 4.4.5 6.4.8 1.6.9 5.8 2.9 6.2 1.2.3 1.2-2 1.7-3.6.3-1 1-1.6 1.9-1.6s1.6.6 1.9 1.6c.5 1.6.5 3.9 1.7 3.6 2-.4 2.1-4.6 2.9-6.2 1-2 1.7-4.3.5-6.4-1.4-2.6-4.7-2.4-7-1.2Zm0 0 2.3 1.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </span>
        <div><strong>NVX Dental Pro</strong><small>Gestão odontológica</small></div>
        <button type="button" className="icon-button sidebar-close" aria-label="Fechar menu" onClick={onClose}><X size={19} /></button>
      </div>
      <div className="role-panel">
        <span className="role-icon"><ClipboardList size={17} /></span>
        <div><label htmlFor="access-role">Perfil de acesso</label>
          <select id="access-role" value={role} onChange={(event) => {
            const selected = event.currentTarget.value
            if (selected === 'admin' || selected === 'dentist' || selected === 'reception') onRoleChange(selected)
          }}>
            <option value="admin">Administrador</option>
            <option value="dentist">Dentista</option>
            <option value="reception">Recepção</option>
          </select>
        </div>
        <ChevronsUpDown size={14} className="role-chevron" aria-hidden="true" />
      </div>
      {role === 'dentist' && dentists.length > 0 && <label className="role-session">
        <span>Dentista da sessão</span><select value={dentistId ?? ''} onChange={(event) => onDentistChange(event.target.value)}>
          {dentists.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>}
      <nav className="main-nav" aria-label="Navegação principal">
        {navigation.filter((item) => canNavigate(item.id, role)).map(({ id, icon: Icon, label }) =>
          <button type="button" key={id} className={'nav-item' + (view === id ? ' nav-active' : '')}
            aria-current={view === id ? 'page' : undefined} onClick={() => onNavigate(id)}>
            <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
            {id === 'agenda' && appointmentsToday > 0 && <span className="nav-count numeric">{appointmentsToday}</span>}
            {id === 'inventory' && lowStock > 0 && <span className="nav-count nav-alert numeric">{lowStock}</span>}
          </button>,
        )}
      </nav>
      <div className="sidebar-footer">
        <span className="clinic-mark">NV</span>
        <div className="clinic-identity"><strong title={clinicName}>{clinicName}</strong><small>Clínica odontológica</small></div>
        <span className="online-dot" aria-hidden="true" />
      </div>
    </aside>
  </>
}
