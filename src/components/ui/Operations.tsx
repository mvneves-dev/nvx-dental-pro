import { useId, useState, type ReactNode } from 'react'
import { Download, Plus } from 'lucide-react'
import type { Agenda } from '../agenda/useAgenda'
import type { Result } from '../../hooks/useDentalStoreV2'
import { SlideOverDrawer, DeleteButton } from './SlideOverDrawer'
export type View = { g: Agenda }
export type Metric = [string, string | number, string?, boolean?]
export function Strip({ items }: { items: Metric[] }) {
  return (
    <section
      className={
        'surface grid grid-cols-2 divide-x ' +
        (items.length === 4 ? 'lg:grid-cols-4' : items.length === 3 ? 'lg:grid-cols-3' : '')
      }
    >
      {items.map(([title, n, hint, red]) => (
        <div className="px-4 py-3" key={title}>
          <p className="text-[11px] font-medium text-zinc-500">{title}</p>
          <p
            className={
              'mt-1 font-mono text-lg font-semibold tracking-tight tabular-nums ' +
              (red ? 'text-red-600' : '')
            }
          >
            {n}
          </p>
          {hint && <small className="font-mono">{hint}</small>}
        </div>
      ))}
    </section>
  )
}
export function Tabs({ labels, tab, set }: { labels: string[]; tab: string; set: (s: string) => void }) {
  return (
    <nav className="flex overflow-x-auto border-b">
      {labels.map((l) => (
        <button
          className={
            'h-9 shrink-0 border-b-2 px-3 text-xs font-medium ' +
            (tab === l ? 'border-zinc-900' : 'border-transparent text-zinc-500 hover:text-zinc-900')
          }
          aria-current={tab === l ? 'page' : undefined}
          key={l}
          onClick={() => set(l)}
        >
          {l}
        </button>
      ))}
    </nav>
  )
}
export function Grid({
  heads,
  children,
  count,
  reset,
}: {
  heads: string[]
  children: ReactNode
  count: number
  reset?: () => void
}) {
  return (
    <div className="surface min-h-36 overflow-auto">
      <table>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {!count && (
        <div className="empty">
          Nenhum registro encontrado.{' '}
          {reset && (
            <button className="btn" onClick={reset}>
              Limpar filtros
            </button>
          )}
        </div>
      )}
    </div>
  )
}
export function Dot({ label, tone = 'bg-zinc-400' }: { label: string; tone?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border bg-white px-2 py-0.5 text-[11px] font-medium">
      <span className={'h-1.5 w-1.5 rounded-full ' + tone} />
      {label}
    </span>
  )
}
export function Actions({
  edit,
  remove,
  children,
}: {
  edit: () => void
  remove: () => void
  children?: ReactNode
}) {
  const [ask, set] = useState(false)
  return (
    <div
      className={
        'inline-flex items-center gap-1 transition-opacity ' +
        (ask ? '' : 'md:opacity-70 hover:opacity-100 focus-within:opacity-100 group-hover:opacity-100')
      }
    >
      {!ask && (
        <>
          {children}
          <button className="btn" onClick={edit}>
            Editar
          </button>
        </>
      )}
      <DeleteButton
        confirming={ask}
        onAsk={set}
        onDelete={() => {
          set(false)
          remove()
        }}
      />
    </div>
  )
}
export function New({ label, run }: { label: string; run: () => void }) {
  return (
    <button className="btn primary" onClick={run}>
      <Plus strokeWidth={1.75} />
      {label}
    </button>
  )
}
export function Csv({ run }: { run: () => void }) {
  return (
    <button className="btn" onClick={run}>
      <Download strokeWidth={1.75} />
      Exportar CSV
    </button>
  )
}
export function Patient({ g, id, plans = false }: View & { id: string; plans?: boolean }) {
  return (
    <button
      className="block text-left font-medium hover:underline"
      onClick={() => g.openRecord(id, plans ? 1 : 0)}
    >
      {g.patient(id).name}
    </button>
  )
}
export function Options({ labels }: { labels: Record<string, string> }) {
  return (
    <>
      {Object.entries(labels).map(([v, l]) => (
        <option value={v} key={v}>
          {l}
        </option>
      ))}
    </>
  )
}
export function Links({
  g,
  patient,
  dentist,
  required = false,
  locked = false,
}: View & {
  patient: string | undefined
  dentist: string | undefined
  required?: boolean
  locked?: boolean
}) {
  return (
    <div className="fields">
      <label>
        Paciente
        <select name="patientId" required={required} disabled={locked} defaultValue={patient}>
          {!locked && <option value="">{required ? 'Selecione' : 'Sem vínculo'}</option>}
          {g.s.patients
            .filter((p) => p.active || p.id === patient)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        Dentista
        <select
          name="dentistId"
          required={required}
          defaultValue={dentist ?? (!g.office ? g.s.activeDentistId : '')}
        >
          {g.office && <option value="">{required ? 'Selecione' : 'Sem vínculo'}</option>}
          {g.s.dentists
            .filter((d) => (d.active || d.id === dentist) && (g.office || d.id === g.s.activeDentistId))
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
        </select>
      </label>
    </div>
  )
}
export type ReadField = (name: string) => string
export function Editor({
  g,
  title,
  close,
  save,
  children,
}: View & {
  title: string
  close: () => void
  save: (field: ReadField) => Result | string
  children: ReactNode
}) {
  const id = useId(),
    [error, set] = useState('')
  return (
    <SlideOverDrawer
      title={title}
      onClose={close}
      footer={
        <>
          <button className="btn" onClick={close}>
            Cancelar
          </button>
          <button className="btn primary" form={id} type="submit">
            Salvar alterações
          </button>
        </>
      }
    >
      <form
        className="space-y-4"
        id={id}
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const result = save((k) => String(data.get(k) ?? '').trim())
          if (typeof result === 'string') set(result)
          else if (!result.ok) set(result.error ?? 'Revise os campos.')
          else {
            g.toast.notify('Alterações salvas.')
            close()
          }
        }}
      >
        {children}
        {error && (
          <p role="alert" className="alert critico">
            {error}
          </p>
        )}
      </form>
    </SlideOverDrawer>
  )
}
