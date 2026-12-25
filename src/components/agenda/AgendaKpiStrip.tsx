import type { Agenda } from './useAgenda'
import { activeVisit, calculateOccupancyRate } from '../../utils/dentalEngine'
import { elapsed, urgency, percent } from './config'
import { CalendarCheck2, Timer, ChartNoAxesColumn, UsersRound } from 'lucide-react'
export function AgendaKpiStrip({ g }: { g: Agenda }) {
  const rate = calculateOccupancyRate(g.visible, g.day, g.s.blocks, g.date),
    minutes = elapsed(g.waiting[0]?.arrivedAt)
  const count = (status: string) => g.day.filter((a) => a.status === status).length
  const cards = [
    {
      label: 'Consultas no dia',
      icon: CalendarCheck2,
      value: g.day.filter(activeVisit).length,
      hint: count('confirmado') + ' confirmadas · ' + count('finalizado') + ' finalizadas',
    },
    {
      label: 'Sala de espera',
      icon: Timer,
      value: g.waiting.length,
      hint: g.waiting.length ? 'máx. ' + minutes + ' min' : 'Sem espera',
      tone: urgency(minutes),
    },
    {
      label: 'Taxa de ocupação',
      icon: ChartNoAxesColumn,
      value: percent(rate),
      hint: (
        <span className="block h-1 w-24 max-w-full overflow-hidden rounded-full bg-zinc-100">
          <span className="block h-full rounded-full bg-zinc-700" style={{ width: rate + '%' }} />
        </span>
      ),
    },
    {
      label: 'Encaixes & faltas',
      icon: UsersRound,
      value: g.queue.length,
      hint: g.urgent + ' urgentes · ' + count('faltou') + (count('faltou') === 1 ? ' falta' : ' faltas'),
    },
  ]
  return (
    <div className="surface grid grid-cols-2 divide-x divide-zinc-200/80 lg:grid-cols-4">
      {cards.map(({ icon: Icon, label, value, hint, tone }) => (
        <div key={label} className="min-w-0 px-3 py-2.5 xl:px-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <Icon strokeWidth={1.75} />
            {label}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 font-mono">
            <strong className="text-lg font-semibold tracking-tight">{value}</strong>
            <span className={'text-[10px] xl:text-[11px] ' + (tone ?? 'text-zinc-500')}>{hint}</span>
          </div>
        </div>
      ))}
    </div>
  )
}
