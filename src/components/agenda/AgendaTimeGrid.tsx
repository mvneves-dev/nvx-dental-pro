import { useRef, useState, type DragEvent, type PointerEvent } from 'react'
import { Lock, Clock3 } from 'lucide-react'
import type { AppointmentV2, DentistV2, ScheduleBlockV2 } from '../../types/dentalFoundation'
import {
  calculateOccupancyRate,
  calculateOverlapColumns,
  timeToMinutes,
  minutesToTime,
  calculateEndTime,
  checkSlotConflict,
  formatDateBR,
} from '../../utils/dentalEngine'
import { statuses, advance, percent, weekdays } from './config'
import type { Agenda } from './useAgenda'
import { PatientBadges } from './PatientBadges'

const first = 420,
  last = 1200
type Ghost = { column: string; start: number; dentistId: string; invalid: boolean }
type Resize = { id: string; origin: number; duration: number }
const range = (a: AppointmentV2 | ScheduleBlockV2) => ({
  id: a.id,
  startMinutes: timeToMinutes(a.startTime),
  endMinutes: timeToMinutes(a.startTime) + a.durationMinutes,
})
export function AgendaTimeGrid({ g }: { g: Agenda }) {
  const [drag, setDrag] = useState<AppointmentV2>(),
    [ghost, setGhost] = useState<Ghost>(),
    [resize, setResize] = useState<Resize>()
  const frame = useRef<HTMLDivElement>(null)
  const week = g.mode === 'Semana',
    scale = g.density === 15 ? 3.4 : 2.2,
    height = (last - first) * scale
  const slots = Array.from({ length: (last - first) / g.density }, (_, i) => first + i * g.density)
  const now = g.now.getHours() * 60 + g.now.getMinutes(),
    lineTop = (now - first) * scale,
    live = now >= first && now < last && (week ? g.days.includes(g.today) : g.date === g.today)
  const columns: { key: string; date: string; d?: DentistV2 }[] = week
    ? g.days.map((date) => ({ key: date, date, ...(g.visible.length === 1 ? { d: g.visible[0]! } : {}) }))
    : g.visible.map((d) => ({ key: d.id, date: g.date, d }))
  const layout = columns.map((column) => {
    const { date, d } = column
    const match = (x: AppointmentV2 | ScheduleBlockV2) =>
      x.date === date && (d ? d.id === x.dentistId : g.visible.some((v) => v.id === x.dentistId))
    const visits = g.rows.filter(match),
      blocks = g.s.blocks.filter(match)
    const positions = calculateOverlapColumns([...visits, ...blocks].map(range))
    const maxColumns = Math.max(1, ...Object.values(positions).map((p) => p.colCount))
    const width = Math.max(week ? 168 : 194, maxColumns * 156)
    return { column, visits, blocks, positions, width }
  })
  function destination(e: DragEvent<HTMLDivElement>, column: (typeof columns)[number]) {
    if (!drag) return
    e.preventDefault()
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
    const start = first + Math.floor(y / scale / g.density) * g.density,
      dentistId = column.d?.id ?? drag.dentistId
    const slot = {
      date: column.date,
      dentistId,
      startTime: minutesToTime(start),
      durationMinutes: drag.durationMinutes,
      ignoreAppointmentId: drag.id,
    }
    const invalid =
      start < first ||
      start + drag.durationMinutes > last ||
      checkSlotConflict(g.s.appointments, g.s.blocks, slot)
    if (e.type === 'drop') {
      g.toast.report(
        g.store.rescheduleAppointment(drag.id, { date: slot.date, startTime: slot.startTime, dentistId }),
        'Consulta reagendada.',
      )
      setGhost(undefined)
      setDrag(undefined)
    } else {
      if (ghost?.start !== start || ghost.column !== column.key)
        setGhost({ start, column: column.key, dentistId, invalid })
      const el = frame.current
      if (el) {
        const rect = el.getBoundingClientRect()
        el.scrollBy(
          e.clientX > rect.right - 40 ? 20 : e.clientX < rect.left + 75 ? -20 : 0,
          e.clientY > rect.bottom - 50 ? 20 : e.clientY < rect.top + 100 ? -20 : 0,
        )
      }
    }
  }
  function adjust(e: PointerEvent, a: AppointmentV2, save = false) {
    if (resize?.id !== a.id) return
    const duration = Math.min(
      240,
      Math.max(15, a.durationMinutes + 15 * Math.round((e.clientY - resize.origin) / (15 * scale))),
    )
    if (!save) {
      if (resize.duration !== duration) setResize({ ...resize, duration })
      return
    }
    setResize(undefined)
    if (duration !== a.durationMinutes)
      g.toast.report(
        g.store.rescheduleAppointment(a.id, {
          dentistId: a.dentistId,
          date: a.date,
          startTime: a.startTime,
          durationMinutes: duration,
        }),
        'Duração atualizada.',
      )
  }
  return (
    <div className="surface min-h-0 min-w-0 flex-1 overflow-auto" ref={frame}>
      <div
        className="grid"
        style={{
          minWidth: layout.reduce((total, x) => total+x.width,56),
          gridTemplateColumns: '56px ' + layout.map((x) => 'minmax(' + x.width + 'px, 1fr)').join(' '),
        }}
      >
        <div className="sticky top-0 left-0 z-40 grid h-16 place-items-center border-r border-b bg-white text-zinc-400">
          <Clock3 strokeWidth={1.75} />
        </div>
        {columns.map(({ key, date, d }, i) => {
          const visits = g.all.filter((a) => a.date === date && (!d || a.dentistId === d.id))
          const busy = visits.some((a) => a.status === 'em_atendimento')
          return (
            <div
              key={key}
              className={
                'sticky top-0 z-30 flex h-16 flex-col justify-center gap-1 border-r border-b px-3 ' +
                (week && date === g.today ? 'bg-indigo-50' : 'bg-white')
              }
            >
              <div className="flex items-center gap-1.5 font-semibold tracking-tight">
                {week ? (
                  <button onClick={() => g.jump(date)}>
                    {weekdays[i]} <span className="font-mono">{formatDateBR(date).slice(0, 5)}</span>
                  </button>
                ) : (
                  <>
                    <i className="size-2 rounded-full" style={{ background: d?.color }} />
                    {d?.name}
                  </>
                )}
                <span className="ml-auto font-mono text-[10px] font-medium text-zinc-500">
                  {percent(calculateOccupancyRate(d ? [d] : g.visible, visits, g.s.blocks, date))}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-zinc-500">
                {week ? visits.length + ' consultas' : d?.chairName}
                {busy && (
                  <span className="flex items-center gap-1 text-indigo-600">
                    <i className="size-1.5 animate-pulse rounded-full bg-indigo-500" />
                    Em atendimento
                  </span>
                )}
              </div>
            </div>
          )
        })}
        <div
          className="sticky left-0 z-20 border-r bg-white font-mono text-[11px] text-zinc-400"
          style={{ height }}
        >
          {slots.map((t) => (
            <span
              className={'absolute right-2 ' + (t % 60 ? 'text-zinc-400' : '')}
              key={t}
              style={{ top: (t - first) * scale + 2 }}
            >
              {minutesToTime(t)}
            </span>
          ))}
          {live && (
            <span
              className="absolute right-0 -translate-y-1/2 rounded-l bg-red-500 px-2 py-0.5 text-white"
              style={{ top: lineTop }}
            >
              {minutesToTime(now)}
            </span>
          )}
        </div>
        {layout.map(({ column, visits, blocks, positions }) => {
          const { key, date, d } = column
          function style(a: AppointmentV2 | ScheduleBlockV2) {
            const { colIndex, colCount } = positions[a.id]!
            return {
              top: (timeToMinutes(a.startTime) - first) * scale + 1,
              height: (resize?.id === a.id ? resize.duration : a.durationMinutes) * scale - 2,
              left: 'calc(' + (100 * colIndex) / colCount + '% + 2px)',
              width: 'calc(' + 100 / colCount + '% - 4px)',
            }
          }
          return (
            <div
              key={key}
              className="relative isolate border-r"
              style={{ height }}
              onDragOver={(e) => destination(e, column)}
              onDrop={(e) => destination(e, column)}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget instanceof Node ? e.relatedTarget : null))
                  setGhost(undefined)
              }}
            >
              {slots.map((t) => {
                const startTime = minutesToTime(t)
                const target =
                  d ??
                  g.visible.find(
                    (x) =>
                      x.workStart <= startTime &&
                      x.workEnd > startTime &&
                      !checkSlotConflict(g.all, g.s.blocks, {
                        dentistId: x.id,
                        date,
                        startTime,
                        durationMinutes: g.density,
                      }),
                  ) ??
                  g.visible[0]!
                const off = startTime < target.workStart || startTime >= target.workEnd
                return (
                  <button
                    key={t}
                    aria-label={'Agendar ' + startTime + ' · ' + target.name}
                    className={
                      'group absolute left-0 w-full border-t text-xs text-zinc-500 hover:bg-zinc-100 ' +
                      (t % 60 ? 'border-dashed border-zinc-100' : 'border-zinc-200/90') +
                      (off ? ' bg-zinc-100/60' : '')
                    }
                    style={{ top: (t - first) * scale, height: g.density * scale }}
                    onClick={() => g.open({ date, startTime, dentistId: target.id })}
                  >
                    <span className="font-mono opacity-0 group-hover:opacity-100 group-focus:opacity-100">
                      + {startTime}
                    </span>
                  </button>
                )
              })}
              {blocks.map((b) => (
                <button
                  key={b.id}
                  style={style(b)}
                  className="agenda-block-pattern absolute flex items-start gap-1.5 overflow-hidden rounded-md border p-2 text-left text-xs font-medium text-zinc-600"
                  onClick={() => g.block(b)}
                >
                  <Lock strokeWidth={1.75} />
                  <span>
                    {b.reason}
                    {week && <small className="block">{g.dentist(b.dentistId).name}</small>}
                  </span>
                </button>
              ))}
              {visits.map((a) => {
                const p = g.patient(a.patientId),
                  next = advance[a.status],
                  box = style(a),
                  resizing = resize?.id === a.id
                const title = [
                  p.name,
                  a.procedureSummary,
                  statuses[a.status],
                  g.dentist(a.dentistId).name,
                ].join(' · ')
                return (
                  <article
                    key={a.id}
                    data-status={a.status}
                    className={'visit group ' + (resizing ? 'z-20 shadow-lg' : '')}
                    style={box}
                    title={title}
                    draggable={!resize}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', a.id)
                      e.dataTransfer.effectAllowed = 'move'
                      setDrag(a)
                    }}
                    onDragEnd={() => {
                      setDrag(undefined)
                      setGhost(undefined)
                    }}
                  >
                    <button
                      className="block h-full w-full cursor-grab text-left"
                      onClick={() => g.inspect(a)}
                    >
                      <span className="absolute inset-x-1.5 top-0.5">
                        <span className="flex items-center justify-between gap-0.5 font-mono text-[10px] font-medium text-zinc-600">
                          <span className="truncate">
                            {a.startTime}–
                            {calculateEndTime(a.startTime, resizing ? resize.duration : a.durationMinutes)}
                          </span>
                          <PatientBadges g={g} a={a} />
                        </span>
                        <span className="block truncate text-xs font-semibold text-zinc-900">{p.name}</span>
                        {box.height >= 44 && (
                          <span className="block truncate text-[11px] leading-3.5 text-zinc-600">
                            {a.type === 'urgencia' && <b className="mr-1 text-red-700">Urgência</b>}
                            {a.procedureSummary}
                          </span>
                        )}
                        {week && <small className="block truncate">{g.dentist(a.dentistId).name}</small>}
                        {box.height >= (week ? 93 : 76) && (
                          <span className="status mt-1">{statuses[a.status]}</span>
                        )}
                      </span>
                    </button>
                    {next && !resize && (
                      <button
                        className="quick"
                        onClick={() =>
                          g.toast.report(
                            g.store.updateAppointmentStatus(a.id, next[0]),
                            'Consulta atualizada.',
                          )
                        }
                      >
                        {next[1]}
                      </button>
                    )}
                    {resizing && (
                      <span className="absolute right-1 bottom-1 rounded bg-zinc-900 px-1 font-mono text-xs text-white">
                        {resize.duration} min
                      </span>
                    )}
                    <div
                      className="handle"
                      title="Arraste para ajustar a duração"
                      draggable
                      onDragStart={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                      }}
                      onPointerDown={(e) => {
                        e.preventDefault()
                        e.currentTarget.setPointerCapture(e.pointerId)
                        setResize({ id: a.id, origin: e.clientY, duration: a.durationMinutes })
                      }}
                      onPointerMove={(e) => adjust(e, a)}
                      onPointerUp={(e) => adjust(e, a, true)}
                      onPointerCancel={() => setResize(undefined)}
                    />
                  </article>
                )
              })}
              {live && (!week || date === g.today) && (
                <div
                  className="pointer-events-none absolute z-10 w-full border-t-2 border-red-500"
                  style={{ top: lineTop }}
                />
              )}
              {drag && ghost?.column === key && (
                <div
                  className={
                    'pointer-events-none absolute inset-x-0 z-20 rounded-md border-2 border-dashed p-1 font-mono text-xs ' +
                    (ghost.invalid
                      ? 'border-red-500 bg-red-50/90 text-red-700'
                      : 'border-emerald-600 bg-emerald-50/90 text-emerald-700')
                  }
                  style={{ top: (ghost.start - first) * scale, height: drag.durationMinutes * scale }}
                >
                  {minutesToTime(ghost.start)}–{minutesToTime(ghost.start + drag.durationMinutes)}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
