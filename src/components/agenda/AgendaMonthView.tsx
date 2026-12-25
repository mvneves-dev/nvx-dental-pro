import type { Agenda } from './useAgenda'
import { weekdays, percent } from './config'
import { calculateOccupancyRate, monday, shiftDay, atNoon } from '../../utils/dentalEngine'
export function AgendaMonthView({ g }: { g: Agenda }) {
  const month = g.date.slice(0, 7),
    start = monday(month + '-01')
  const count =
    Math.ceil(
      (new Date(atNoon(g.date).getFullYear(), atNoon(g.date).getMonth() + 1, 0).getDate() +
        ((atNoon(month + '-01').getDay() + 6) % 7)) /
        7,
    ) * 7
  return (
    <div className="surface min-h-0 flex-1 overflow-auto">
      <div className="grid min-w-[770px] grid-cols-7">
        {weekdays.map((w) => (
          <div key={w} className="eyebrow sticky top-0 border-b bg-white p-2 text-center">
            {w}
          </div>
        ))}
        {Array.from({ length: count }, (_, i) => {
          const date = shiftDay(start, i),
            rows = g.all.filter((a) => a.date === date),
            filtered = rows.filter((a) => !g.status || a.status === g.status),
            rate = calculateOccupancyRate(g.visible, rows, g.s.blocks, date)
          return (
            <button
              key={date}
              className={
                'flex min-h-32 flex-col gap-1 border-r border-b p-2 text-left text-[11px] hover:bg-zinc-50 ' +
                (date === g.date ? 'ring-1 ring-zinc-600 ring-inset ' : '') +
                (!date.startsWith(month) ? 'bg-zinc-50 text-zinc-400' : '')
              }
              onClick={() => g.jump(date)}
            >
              <span className="flex w-full items-center gap-1 font-mono">
                <span
                  className={'rounded px-1.5 py-0.5 ' + (date === g.today ? 'bg-zinc-900 text-white' : '')}
                >
                  {Number(date.slice(-2))}
                </span>
                <span className="count">{filtered.length}</span>
                <small className="ml-auto">{percent(rate)}</small>
              </span>
              <span className="h-1 w-full rounded bg-zinc-100">
                <span className="block h-full rounded bg-zinc-500" style={{ width: rate + '%' }} />
              </span>
              {filtered.slice(0, 3).map((a) => (
                <span data-status={a.status} className="pill w-full truncate" key={a.id}>
                  <span className="font-mono">{a.startTime}</span> {g.patient(a.patientId).name}
                </span>
              ))}
              {filtered.length > 3 && <small>+{filtered.length - 3} mais</small>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
