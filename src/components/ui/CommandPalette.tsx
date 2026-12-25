import { useState, useEffect, useRef } from 'react'
import { Search, Plus, Lock, CalendarDays, UserRound, Clock, CornerDownLeft } from 'lucide-react'
import type { Agenda } from '../agenda/useAgenda'
import { modes, normalize } from '../agenda/config'
import { Modal } from './SlideOverDrawer'
import { formatDateBR } from '../../utils/dentalEngine'
export function CommandPalette({ g }: { g: Agenda }) {
  const [query, setQuery] = useState(''),
    [index, setIndex] = useState(0)
  const active = useRef<HTMLButtonElement>(null)
  const close = () => g.setPalette(false)
  const items = [
    { icon: Plus, label: 'Novo agendamento', hint: 'N', run: () => g.open() },
    { icon: Lock, label: 'Novo bloqueio', hint: 'Agenda', run: () => g.block() },
    { icon: CalendarDays, label: 'Ir para hoje', hint: 'T', run: () => g.jump(g.today) },
    ...modes.map((m, i) => ({
      icon: CalendarDays,
      label: 'Agenda · ' + m,
      hint: String(i + 1),
      run: () => {
        g.navigate('agenda')
        g.setMode(m)
      },
    })),
    ...g.pages.map((m) => ({ icon: m.icon, label: m.label, hint: m.group, run: () => g.navigate(m.id) })),
    ...g.s.appointments
      .filter((a) => query.trim() || a.date === g.date)
      .map((a) => ({
        icon: Clock,
        label: a.startTime + ' · ' + g.patient(a.patientId).name,
        hint: formatDateBR(a.date) + ' · ' + a.code + ' · ' + a.procedureSummary,
        run: () => g.inspect(a),
      })),
    ...g.s.patients
      .filter((p) => p.active)
      .map((p) => ({
        icon: UserRound,
        label: p.name,
        hint: [p.code,p.phone, ...p.anamnesisAlerts.map((a) => a.label)].join(' · '),
        run: () => g.openRecord(p.id),
      })),
  ].filter((x) => normalize(x.label + ' ' + x.hint).includes(normalize(query.trim())))
  useEffect(() => active.current?.scrollIntoView({ block: 'nearest' }), [index, query])
  function choose(i: number) {
    const item = items[i]
    if (item) {
      close()
      item.run()
    }
  }
  return (
    <Modal
      title="Busca rápida"
      className="mx-auto mt-[12vh] w-full max-w-xl rounded-xl shadow-2xl"
      onClose={close}
    >
      <section
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            choose(index)
          }
          if (items.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault()
            setIndex((index + items.length + (e.key === 'ArrowUp' ? -1 : 1)) % items.length)
          }
        }}
      >
        <div className="flex items-center gap-3 border-b px-4">
          <Search strokeWidth={1.75} />
          <input
            className="h-14! flex-1 border-none! px-0! outline-none!"
            aria-label="Buscar"
            placeholder="Buscar paciente, consulta ou ação…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setIndex(0)
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="max-h-[58dvh] overflow-auto p-1.5">
          {items.map(({ icon: Icon, label, hint }, i) => (
            <button
              key={i}
              ref={index === i ? active : null}
              className={
                'flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-zinc-50 ' +
                (i === index ? 'bg-zinc-100' : '')
              }
              onClick={() => choose(i)}
            >
              <Icon strokeWidth={1.75} />
              <span>
                {label}
                <small className="block">{hint}</small>
              </span>
              {i === index && <CornerDownLeft className="ml-auto" strokeWidth={1.75} />}
            </button>
          ))}
          {!items.length && <p className="empty">Nenhum resultado. Tente outro nome ou código.</p>}
        </div>
      </section>
    </Modal>
  )
}
