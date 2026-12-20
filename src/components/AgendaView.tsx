import {
  Armchair, CalendarDays, ChevronLeft, ChevronRight, Clock3, LockKeyhole,
  MessageCircle, Pencil, Plus, UsersRound, X,
} from 'lucide-react'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { CHAIRS } from '../types/dental'
import type { Appointment, Chair, DentalState, ScheduleBlock } from '../types/dental'
import { appointmentTypes, confirmationHref, formatTime, initials, shiftDate, weekStart } from '../utils/clinic'
import { formatDateBR, timeToMinutes } from '../utils/format'
import type { AgendaModal } from './AgendaDialog'
import { StatusSelect } from './StatusSelect'

interface AgendaProps {
  state: DentalState
  date: string
  today: string
  waitlistOpen: boolean
  onDate: (date: string) => void
  onWaitlist: (open: boolean) => void
  onModal: (modal: AgendaModal) => void
  onPatient: (id: string) => void
  onStatus: (id: string, status: Appointment['status']) => void
}

interface CalendarColumn {
  id: string
  date: string
  label: string
  detail: string
  color?: string
  dentistId?: string
  chair?: Chair
}

type CalendarEvent = { id: string; start: number; end: number } &
  ({ kind: 'appointment'; value: Appointment } | { kind: 'block'; value: ScheduleBlock })

interface EventPosition {
  event: CalendarEvent
  lane: number
  lanes: number
}

function layoutEvents(events: CalendarEvent[], minDuration: number): EventPosition[] {
  const groups: EventPosition[][] = []
  let ends: number[] = []
  let groupEnd = -1
  const sorted = [...events].sort((a, b) => a.start - b.start || b.end - a.end)
  for (const event of sorted) {
    if (event.start >= groupEnd) {
      groups.push([])
      groupEnd = -1
      ends = []
    }
    const end = Math.max(event.end, event.start + minDuration)
    let lane = ends.findIndex((time) => time <= event.start)
    if (lane < 0) lane = ends.length
    ends[lane] = end
    groupEnd = Math.max(groupEnd, end)
    groups.at(-1)?.push({ event, lane, lanes: ends.length })
  }
  return groups.flatMap((group) => group.map((entry) => ({ ...entry, lanes: Math.max(...group.map(({ lanes }) => lanes)) })))
}

function describeBlock(block: ScheduleBlock, state: DentalState): string {
  const dentist = state.dentists.find(({ id }) => id === block.dentistId)?.name
  return [dentist, block.chair].filter(Boolean).join(' · ') || 'Toda a clínica'
}

function appointmentEvents(state: DentalState, column: CalendarColumn): CalendarEvent[] {
  const matches = (value: Appointment) => value.date === column.date &&
    (!column.dentistId || column.dentistId === value.dentistId) && (!column.chair || column.chair === value.chair)
  const visits = state.appointments.filter(matches).map((value): CalendarEvent => {
    const start = timeToMinutes(value.startTime)
    return { kind: 'appointment', value, start, end: start + value.durationMinutes, id: value.id }
  })
  const blocks = state.scheduleBlocks.filter((value) => {
    if (value.date !== column.date) return false
    if (!value.dentistId && !value.chair) return true
    if (!column.dentistId && !column.chair) return true
    return (!column.dentistId && Boolean(value.dentistId)) || (!column.chair && Boolean(value.chair)) ||
      Boolean(column.dentistId && value.dentistId === column.dentistId) || Boolean(column.chair && column.chair === value.chair)
  }).map((value): CalendarEvent => ({
    kind: 'block', value, start: timeToMinutes(value.startTime), end: timeToMinutes(value.endTime), id: value.id,
  }))
  return [...visits, ...blocks]
}

export function AgendaView({ state, date, today, waitlistOpen, onDate, onWaitlist, onModal, onPatient, onStatus }: AgendaProps) {
  const [mode, setMode] = useState<'day' | 'week'>('day')
  const [group, setGroup] = useState<'dentist' | 'chair'>('dentist')
  const [dentist, setDentist] = useState('')
  const [chair, setChair] = useState<Chair | ''>('')
  const monday = weekStart(date)
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
  const selectedDate = new Date(date + 'T12:00:00')
  const allDates = Array.from({ length: 7 }, (_, index) => shiftDate(monday, index))
  const scope = { ...(dentist ? { dentistId: dentist } : {}), ...(chair ? { chair } : {}) }
  const columns: CalendarColumn[] = mode === 'week' ? allDates.map((day) => ({
    id: day, date: day, label: weekday.format(new Date(day + 'T12:00:00')).replace('.', ''),
    detail: formatDateBR(day).slice(0, 5), ...scope,
  })) : group === 'dentist' ? state.dentists.filter(({ id }) => !dentist || id === dentist).map((item) => ({
    ...scope, id: item.id, date, label: item.name, detail: item.specialty, color: item.color, dentistId: item.id,
  })) : CHAIRS.filter((item) => !chair || item === chair).map((item) => ({
    ...scope, id: item, date, label: item, detail: 'Consultório', chair: item,
  }))
  const events = columns.map((column) => appointmentEvents(state, column))
  const allEvents = events.flat()
  const startHour = Math.min(8, ...allEvents.map(({ start }) => Math.floor(start / 60)))
  const endHour = Math.min(24, Math.max(18, ...allEvents.map(({ end }) => Math.ceil(end / 60))))
  const hourHeight = mode === 'week' ? 84 : 98
  const chartHeight = (endHour - startHour) * hourHeight
  const minHeight = mode === 'week' ? 53 : 61
  const startMinute = startHour * 60
  const pixels = (minutes: number) => minutes * hourHeight / 60
  const hours = Array.from({ length: endHour - startHour }, (_, index) => startHour + index)
  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const periodLabel = mode === 'week' ? formatDateBR(monday).slice(0, 5) + ' – ' + formatDateBR(shiftDate(monday, 6)) :
    new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(selectedDate)

  return <div className="view-stack">
    <div className="view-intro">
      <div><h1>Agenda inteligente</h1><p>Organize consultas, horários bloqueados e encaixes.</p></div>
      <div className="agenda-intro-actions">
        <button type="button" className="button secondary" onClick={() => onModal({ type: 'block', date })}><LockKeyhole size={16} /> Bloquear horário</button>
        <button type="button" className="button secondary" aria-expanded={waitlistOpen} onClick={() => onWaitlist(!waitlistOpen)}>
          <UsersRound size={17} /> Fila de espera <span className="count-label numeric">{state.waitlist.length}</span>
        </button>
      </div>
    </div>
    <div className={'agenda-layout' + (waitlistOpen ? ' agenda-with-waitlist' : '')}>
      <section className="panel calendar-panel" aria-label="Grade de agendamentos">
        <div className="calendar-toolbar">
          <div className="calendar-date-nav">
            <button type="button" className="icon-button bordered" aria-label="Anterior" onClick={() => onDate(shiftDate(date, mode === 'day' ? -1 : -7))}><ChevronLeft size={17} /></button>
            <button type="button" className="button secondary today-button" onClick={() => onDate(today)}>Hoje</button>
            <button type="button" className="icon-button bordered" aria-label="Próximo" onClick={() => onDate(shiftDate(date, mode === 'day' ? 1 : 7))}><ChevronRight size={17} /></button>
            <div className="period-label"><CalendarDays size={16} /><strong>{periodLabel}</strong>
              <input type="date" value={date} aria-label="Ir para uma data" onChange={(event) => {
                if (event.target.value) onDate(event.target.value)
              }} />
            </div>
          </div>
          <div className="segmented" aria-label="Visualização da agenda">
            <button type="button" aria-pressed={mode === 'day'} onClick={() => setMode('day')}>Dia</button>
            <button type="button" aria-pressed={mode === 'week'} onClick={() => setMode('week')}>Semana</button>
          </div>
        </div>
        <div className="calendar-filters">
          <select className="compact-field" aria-label="Filtrar por dentista" value={dentist} onChange={(event) => setDentist(event.target.value)}>
            <option value="">Todos os dentistas</option>
            {state.dentists.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <select className="compact-field" aria-label="Filtrar por cadeira" value={chair}
            onChange={(event) => setChair(event.target.value as Chair | '')}>
            <option value="">Todas as cadeiras</option>
            {CHAIRS.map((item) => <option key={item}>{item}</option>)}
          </select>
          {mode === 'day' && <select className="compact-field calendar-group" aria-label="Agrupar agenda por"
            value={group} onChange={(event) => setGroup(event.target.value === 'chair' ? 'chair' : 'dentist')}>
            <option value="dentist">Por dentista</option><option value="chair">Por cadeira</option>
          </select>}
        </div>
        {columns.length === 0 && <p className="empty-copy">Nenhum dentista cadastrado para exibir na agenda.</p>}
        {columns.length > 0 && <div className="calendar-scroll">
          <div className={'calendar-grid calendar-' + mode} style={{ '--columns': columns.length, '--hour-height': hourHeight + 'px' } as CSSProperties}>
            <div className="calendar-corner"><Clock3 size={16} /></div>
            {columns.map((column) => <div className={'calendar-heading' + (mode === 'week' && column.date === today ? ' column-today' : '')} key={column.id}>
              {mode === 'day' && <span className="column-symbol" style={column.color ? { color: column.color } : undefined}>
                {column.color ? <span className="status-dot" /> : <Armchair size={16} />}
              </span>}
              <div><strong>{column.label}</strong><small className={mode === 'week' ? 'numeric' : ''}>{column.detail}</small></div>
            </div>)}
            <div className="calendar-hours" style={{ height: chartHeight }}>
              {hours.map((hour) => <time key={hour} className="numeric" style={{ top: (hour - startHour) * hourHeight }}>{formatTime(hour * 60)}</time>)}
            </div>
            {columns.map((column, columnIndex) => <div key={column.id} className="calendar-column" style={{ height: chartHeight }}>
              {hours.map((hour) => <button type="button" key={hour} className="calendar-slot"
                style={{ top: (hour - startHour) * hourHeight }}
                aria-label={'Agendar em ' + formatDateBR(column.date) + ' às ' + formatTime(hour * 60) + ' — ' + column.label}
                onClick={() => onModal({
                  type: 'appointment', date: column.date, startTime: formatTime(hour * 60),
                  ...(column.dentistId ? { dentistId: column.dentistId } : {}), ...(column.chair ? { chair: column.chair } : {}),
                })}><Plus size={16} /></button>)}
              {column.date === today && nowMinutes >= startMinute && nowMinutes < endHour * 60 &&
                <div className="calendar-now" style={{ top: pixels(nowMinutes - startMinute) }} aria-hidden="true" />}
              {layoutEvents(events[columnIndex] ?? [], minHeight / hourHeight * 60).map(({ event, lane, lanes }) => {
                const style = {
                  top: pixels(event.start - startMinute) + 2,
                  height: Math.max(minHeight, pixels(event.end - event.start) - 4),
                  left: 'calc(' + lane * 100 / lanes + '% + 3px)',
                  width: 'calc(' + 100 / lanes + '% - 6px)',
                }
                if (event.kind === 'block') {
                  const block = event.value
                  return <button type="button" key={event.id} className="calendar-event block-event" style={style} title={describeBlock(block, state)}
                    onClick={() => onModal({ type: 'block', date: block.date, block })}>
                    <span className="event-time numeric">{block.startTime}–{block.endTime}</span>
                    <strong><LockKeyhole size={12} />{block.reason}</strong><small>{describeBlock(block, state)}</small>
                  </button>
                }
                const appointment = event.value
                const patient = state.patients.find(({ id }) => id === appointment.patientId)
                const dentistName = state.dentists.find(({ id }) => id === appointment.dentistId)?.name ?? 'o dentista'
                const whatsapp = confirmationHref(patient, appointment, dentistName)
                return <article key={event.id} className={'calendar-event event-' + appointment.status} style={style}>
                  <div className="event-top">
                    <time className="event-time numeric" dateTime={appointment.startTime}>{appointment.startTime}–{formatTime(event.end)}</time>
                    <span className="event-actions">
                      {whatsapp && <a className="icon-button" href={whatsapp} target="_blank" rel="noreferrer" aria-label="Confirmar pelo WhatsApp"><MessageCircle size={14} /></a>}
                      <button type="button" className="icon-button" onClick={() => onModal({ type: 'appointment', date: appointment.date, appointment })}
                        aria-label="Editar agendamento"><Pencil size={13} /></button>
                    </span>
                  </div>
                  <button type="button" className="event-patient" title={patient?.name} disabled={!patient}
                    onClick={() => patient && onPatient(patient.id)}>{patient?.name ?? 'Paciente'}</button>
                  <div className="event-bottom">
                    <StatusSelect status={appointment.status} onChange={(status) => onStatus(appointment.id, status)} />
                    <small>{appointmentTypes[appointment.type]} · {group === 'chair' ? dentistName : appointment.chair}</small>
                  </div>
                </article>
              })}
            </div>)}
          </div>
        </div>}
      </section>
      {waitlistOpen && <aside className="panel waitlist-panel" aria-label="Fila de espera">
        <div className="section-head"><div><h2>Fila de espera</h2><p>{state.waitlist.length} aguardando encaixe</p></div>
          <button type="button" className="icon-button" aria-label="Fechar fila de espera" onClick={() => onWaitlist(false)}><X size={17} /></button>
        </div>
        <button type="button" className="button secondary waitlist-add" onClick={() => onModal({ type: 'waitlist' })}><Plus size={16} /> Adicionar encaixe</button>
        {!state.waitlist.length && <p className="empty-copy">Nenhum paciente na fila de espera.</p>}
        {[...state.waitlist].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((entry) => {
          const patient = state.patients.find(({ id }) => id === entry.patientId)
          const dentist = state.dentists.find(({ id }) => id === entry.dentistId)
          return <article className="waitlist-card" key={entry.id}>
            <div className="quick-row"><span className="avatar">{initials(patient?.name ?? '')}</span>
              <button type="button" className="patient-link" disabled={!patient} onClick={() => patient && onPatient(patient.id)}>
                <strong>{patient?.name ?? 'Paciente'}</strong><small>{dentist?.name ?? 'Qualquer dentista'}</small>
              </button>
              <button type="button" className="icon-button" aria-label="Editar encaixe"
                onClick={() => onModal({ type: 'waitlist', entry })}><Pencil size={14} /></button>
            </div>
            <p><Clock3 size={13} /> {entry.preferredPeriod === 'manha' ? 'Manhã' : entry.preferredPeriod === 'tarde' ? 'Tarde' : 'Qualquer período'}</p>
            {entry.notes && <p className="waitlist-notes">{entry.notes}</p>}
            <button type="button" className="text-button" onClick={() => onModal({ type: 'appointment', date, entry })}>Agendar agora <ChevronRight size={15} /></button>
          </article>
        })}
      </aside>}
    </div>
  </div>
}
