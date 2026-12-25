import { ChevronLeft, ChevronRight, Download, PanelRight, CalendarDays } from 'lucide-react'
import { atNoon, formatDateBR } from '../../utils/dentalEngine'
import { modes, statuses, keys } from './config'
import type { Agenda } from './useAgenda'
export function AgendaToolbar({ g }: { g: Agenda }) {
  const weekly = g.mode === 'Semana' || (g.mode === 'Lista' && g.week)
  const title = weekly
    ? formatDateBR(g.days[0]!) + ' – ' + formatDateBR(g.days[6]!)
    : atNoon(g.date)
        .toLocaleDateString(
          'pt-BR',
          g.mode === 'Mês'
            ? { month: 'long', year: 'numeric' }
            : { weekday: 'long', day: 'numeric', month: 'long' },
        )
        .replace(/(^|de )\p{L}/gu, (s) => s.toUpperCase().replace('DE ', 'de '))
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="segments">
        <button title="Anterior" onClick={() => g.move(-1)}>
          <ChevronLeft strokeWidth={1.75} />
        </button>
        <button title="Hoje (T)" onClick={() => g.setDate(g.today)}>
          Hoje
        </button>
        <button title="Próximo" onClick={() => g.move(1)}>
          <ChevronRight strokeWidth={1.75} />
        </button>
      </div>
      <label className="relative flex h-8 cursor-pointer items-center gap-2 overflow-hidden font-semibold tracking-tight">
        <CalendarDays strokeWidth={1.75} />
        {title}
        <input
          aria-label="Selecionar data"
          type="date"
          className="absolute inset-0 w-full opacity-0"
          value={g.date}
          onClick={(e) => e.currentTarget.showPicker?.()}
          onChange={(e) => {
            if (e.target.value) g.setDate(e.target.value)
          }}
        />
      </label>
      <div className="segments ml-auto">
        {modes.map((m, i) => (
          <button
            title={m + ' (' + (i + 1) + ')'}
            key={m}
            aria-pressed={g.mode === m}
            onClick={() => g.setMode(m)}
          >
            {m}
          </button>
        ))}
      </div>
      <select
        aria-label="Dentista"
        disabled={!g.office}
        value={g.selected}
        onChange={(e) => g.setFilter(e.target.value)}
      >
        {g.office && <option value="">Todos os dentistas</option>}
        {g.dentists.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
      <select aria-label="Status" value={g.status} onChange={(e) => g.setStatus(e.target.value)}>
        <option value="">Todos os status</option>
        {keys(statuses).map((k) => (
          <option key={k} value={k}>
            {statuses[k]}
          </option>
        ))}
      </select>
      {['Dia', 'Semana'].includes(g.mode) && (
        <select
          aria-label="Intervalo da grade"
          className="font-mono"
          value={g.density}
          onChange={(e) => g.setDensity(Number(e.target.value))}
        >
          <option value="15">15 min</option>
          <option value="30">30 min</option>
        </select>
      )}
      <button title="Exportar CSV" className="btn" onClick={g.exportRows}>
        <Download strokeWidth={1.75} />
        <span className="hidden 2xl:inline">CSV</span>
      </button>
      <button
        className="btn"
        title="Painel operacional"
        aria-expanded={g.rail}
        onClick={() => g.setRail(!g.rail)}
      >
        <PanelRight strokeWidth={1.75} />
        <span className="count">{g.waiting.length + g.urgent}</span>
      </button>
    </div>
  )
}
