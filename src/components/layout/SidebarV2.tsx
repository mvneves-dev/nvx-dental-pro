import type { Agenda } from '../agenda/useAgenda'
import { roles, keys } from '../agenda/config'
import { Modal } from '../ui/SlideOverDrawer'
import { ShieldCheck } from 'lucide-react'
export function SidebarV2({ g }: { g: Agenda }) {
  const { s, store } = g
  const body = (
    <aside className="flex h-dvh w-60 shrink-0 flex-col border-r border-zinc-200/80 bg-white">
      <div className="flex h-14 items-center gap-2.5 border-b px-4">
        <div className="brand" aria-hidden="true">
          <i />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold tracking-tight">NVX Dental Pro</p>
          <p className="truncate text-[11px] text-zinc-500">
            {s.clinic.name} — {s.clinic.address.split('—').at(-1)?.split('/')[0]}
          </p>
        </div>
      </div>
      <nav className="flex-1 space-y-6 overflow-auto px-2.5 py-5">
        {['Clínica', 'Gestão'].map((group) => (
          <div key={group}>
            <p className="eyebrow mb-2 px-2">{group}</p>
            {g.pages
              .filter((m) => m.group === group)
              .map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  className="navitem"
                  aria-current={g.current.id === id ? 'page' : undefined}
                  onClick={() => g.navigate(id)}
                >
                  <Icon size={16} strokeWidth={1.75} />
                  {label}
                  {(id === 'agenda' || id === 'patients') && (
                    <span className="count ml-auto">
                      {id === 'agenda' ? g.todayCount : s.patients.filter((p) => p.active).length}
                    </span>
                  )}
                </button>
              ))}
          </div>
        ))}
      </nav>
      <div className="space-y-2 border-t p-3">
        <p className="eyebrow flex items-center gap-1.5">
          <ShieldCheck strokeWidth={1.75} />
          Perfil RBAC
        </p>
        <select
          className="w-full"
          aria-label="Perfil RBAC"
          value={s.activeRole}
          onChange={(e) => {
            const role = keys(roles).find((r) => r === e.target.value)
            if (role && g.toast.report(store.setActiveRole(role), 'Perfil atualizado.')) {
              g.clear()
              g.navigate(
                role === 'clinic_admin' ? 'dashboard' : g.current.id === 'settings' ? 'agenda' : g.current.id,
              )
            }
          }}
        >
          {keys(roles).map((role) => (
            <option key={role} value={role}>
              {roles[role]}
            </option>
          ))}
        </select>
        {!g.office && (
          <label>
            Dentista ativo
            <select
              className="w-full"
              value={s.activeDentistId}
              onChange={(e) => {
                g.toast.report(store.setActiveDentistId(e.target.value), 'Dentista atualizado.')
                g.setMenu(false)
              }}
            >
              {s.dentists
                .filter((d) => d.active)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
    </aside>
  )
  return (
    <>
      <div className="hidden lg:block">{body}</div>
      {g.menu && (
        <Modal title="Navegação" className="sheet left-sheet" onClose={() => g.setMenu(false)}>
          {body}
        </Modal>
      )}
    </>
  )
}
