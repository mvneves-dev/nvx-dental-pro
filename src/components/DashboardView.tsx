import {
  ArrowRight, CalendarCheck2, CalendarDays, Cake, CircleDollarSign, Clock3, CreditCard,
  MessageCircle, Package, RotateCcw, Target, UsersRound,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Appointment, DentalState } from '../types/dental'
import { appointmentStatuses, appointmentTypes, initials, inventoryAlerts, shiftDate, whatsappHref } from '../utils/clinic'
import { addCalendarMonths, formatBRL, formatDateBR, timeToMinutes } from '../utils/format'
import { StatusSelect } from './StatusSelect'

interface DashboardProps {
  state: DentalState
  today: string
  onAgenda: (waitlist?: boolean) => void
  onInventory: () => void
  onPatient: (id: string) => void
  onStatus: (id: string, status: Appointment['status']) => void
}

function Kpi({ label, value, icon: Icon, tone, children }: {
  label: string; value: string; icon: LucideIcon; tone: string; children: ReactNode
}) {
  return <article className="panel kpi">
    <div className="kpi-top"><span className={'metric-icon ' + tone}><Icon size={19} strokeWidth={1.85} /></span><span>{label}</span></div>
    <strong className="kpi-value numeric">{value}</strong>
    <div className="kpi-detail">{children}</div>
  </article>
}

function FinanceChart({ state, today }: { state: DentalState; today: string }) {
  const [months, setMonths] = useState(6)
  const anchor = new Date(today.slice(0, 7) + '-01T12:00:00')
  const periods = Array.from({ length: months }, (_, index) => {
    const start = addCalendarMonths(anchor, index + 1 - months)
    const month = start.slice(0, 7)
    const label = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
      .format(new Date(start + 'T12:00:00')).replace('.', '')
    const paid = state.transactions.filter((entry) => entry.status === 'pago' && entry.paidAt?.startsWith(month))
    const total = (type: 'receita' | 'despesa') => paid.filter((entry) => entry.type === type).reduce((sum, entry) => sum + entry.amount, 0)
    return { month, label, income: total('receita'), expense: total('despesa') }
  })
  const highest = Math.max(100, ...periods.flatMap((period) => [period.income, period.expense]))
  const scale = 10 ** Math.floor(Math.log10(highest))
  const step = Math.ceil(highest / scale / 4) * scale
  const maximum = step * 4
  const width = 660
  const plot = 585
  const axis = 57
  const baseline = 172
  const chartHeight = 150
  return <section className="panel chart-panel">
    <div className="section-head">
      <div><h2>Fluxo de caixa</h2><p>Receitas e despesas pagas por mês</p></div>
      <select aria-label="Período do fluxo de caixa" className="compact-field" value={months}
        onChange={(event) => setMonths(Number(event.target.value))}>
        <option value={6}>Últimos 6 meses</option><option value={3}>Últimos 3 meses</option>
      </select>
    </div>
    <div className="chart-legend"><span><i className="legend-income" />Receitas</span><span><i className="legend-expense" />Despesas</span></div>
    <svg viewBox={'0 0 ' + width + ' 202'} className="finance-svg" role="img" aria-label="Gráfico de receitas e despesas pagas por mês">
      {Array.from({ length: 5 }, (_, index) => {
        const value = step * index
        const y = baseline - chartHeight / 4 * index
        return <g key={value}><line x1={axis} x2={axis + plot} y1={y} y2={y} className="chart-grid" />
          <text x={axis - 10} y={y + 4} textAnchor="end" className="chart-axis">{value >= 1000 ? 'R$ ' + value / 1000 + ' mil' : 'R$ ' + value}</text></g>
      })}
      {periods.map(({ month, label, income, expense }, index) => {
        const center = axis + plot / months * (index + 0.5)
        const incomeHeight = chartHeight * income / maximum
        const expenseHeight = chartHeight * expense / maximum
        return <g key={month}>
          <title>{label + ' — Receitas: ' + formatBRL(income) + ' · Despesas: ' + formatBRL(expense)}</title>
          <rect x={center - 25} y={baseline - incomeHeight} width={22} height={incomeHeight} rx={4} className="legend-income" />
          <rect x={center + 3} y={baseline - expenseHeight} width={22} height={expenseHeight} rx={4} className="legend-expense" />
          <text x={center} y={193} textAnchor="middle" className="chart-month">{label}</text>
        </g>
      })}
    </svg>
  </section>
}

function AgendaChart({ appointments }: { appointments: Appointment[] }) {
  const total = Math.max(1, appointments.length)
  return <section className="panel chart-panel">
    <div className="section-head"><div><h2>Status da agenda</h2><p>Distribuição dos atendimentos de hoje</p></div></div>
    <svg className="agenda-status-svg" viewBox="0 0 480 158" role="img" aria-label="Distribuição de consultas por status">
      {Object.entries(appointmentStatuses).map(([status, label], index) => {
        const count = appointments.filter((appointment) => appointment.status === status).length
        const y = 15 + index * 24
        return <g key={status}>
          <text x={0} y={y + 4} className="chart-axis">{label}</text>
          <rect x={128} y={y - 6} height={12} width={309} rx={5} className="chart-track" />
          <rect x={128} y={y - 6} height={12} width={309 * count / total} rx={5} className="legend-income" />
          <text x={464} y={y + 4} textAnchor="end" className="chart-axis">{count}</text>
        </g>
      })}
    </svg>
  </section>
}

export function DashboardView({ state, today, onAgenda, onInventory, onPatient, onStatus }: DashboardProps) {
  const admin = state.activeRole === 'admin'
  const dayAppointments = state.appointments.filter((appointment) => appointment.date === today)
  const activeAppointments = dayAppointments.filter(({ status }) => status !== 'cancelado')
  const confirmed = activeAppointments.filter(({ status }) => status === 'confirmado' || status === 'em_atendimento' || status === 'concluido').length
  const confirmation = activeAppointments.length ? Math.round(confirmed * 100 / activeAppointments.length) : 0
  const plans = state.treatmentPlans
  const converted = plans.filter(({ status }) => status === 'aprovado' || status === 'em_andamento' || status === 'concluido').length
  const conversion = plans.length ? Math.round(converted * 100 / plans.length) : 0
  const income = state.transactions.filter((entry) => entry.type === 'receita' && entry.status === 'pago' &&
    entry.paidAt?.startsWith(today.slice(0, 7))).reduce((sum, entry) => sum + entry.amount, 0)
  const pending = state.transactions.filter(({ type, status }) => type === 'receita' && status !== 'pago')
  const overdue = pending.filter(({ status, dueDate }) => status === 'atrasado' || dueDate < today)
  const overdueTotal = overdue.reduce((sum, entry) => sum + entry.amount, 0)
  const goal = state.clinic.monthlySalesGoal
  const progress = goal > 0 ? Math.floor(income * 100 / goal) : 0
  const now = new Date()
  const currentMinute = now.getHours() * 60 + now.getMinutes()
  const passed = (entry: Appointment) => entry.status !== 'em_atendimento' &&
    timeToMinutes(entry.startTime) + entry.durationMinutes < currentMinute
  const upcoming = activeAppointments.filter(({ status }) => status !== 'faltou' && status !== 'concluido')
    .sort((a, b) => Number(passed(a)) - Number(passed(b)) || a.startTime.localeCompare(b.startTime))
  const returns = state.patients.filter((patient) => patient.status !== 'inativo' &&
    patient.returnDueDate && patient.returnDueDate <= shiftDate(today, 7))
    .sort((a, b) => (a.returnDueDate ?? '').localeCompare(b.returnDueDate ?? ''))
  const date = new Date(today + 'T12:00:00')
  const birthdays = state.patients.flatMap((patient) => {
    if (patient.status === 'inativo') return []
    const monthDay = patient.birthDate.slice(5)
    const thisYear = date.getFullYear() + '-' + monthDay
    const birthday = thisYear < today ? date.getFullYear() + 1 + '-' + monthDay : thisYear
    return birthday <= shiftDate(today, 7) && formatDateBR(birthday) ? [{ patient, birthday }] : []
  }).sort((a, b) => a.birthday.localeCompare(b.birthday))
  const alerts = inventoryAlerts(state, today)
  const stockAlerts = [...alerts.low, ...alerts.expiring.filter((item) => !alerts.low.includes(item))]
  const dateLabel = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' }).format(date)

  return <div className="view-stack">
    <div className="view-intro dashboard-intro">
      <div><h1>Visão geral</h1><p>Acompanhe a operação e os resultados da sua clínica.</p></div>
      <div className="date-chip"><CalendarDays size={16} /><time dateTime={today}>{dateLabel}</time></div>
    </div>
    <div className="kpi-grid">
      <Kpi label="Consultas hoje" value={String(activeAppointments.length)} icon={CalendarDays} tone="tone-teal">
        <span className="mini-tag tone-teal numeric">{confirmation}%</span> de confirmação
      </Kpi>
      {admin ? <>
        <Kpi label="Faturamento do mês" value={formatBRL(income)} icon={CircleDollarSign} tone="tone-blue">
          {goal > 0 ? <div className="goal-line"><progress aria-label="Progresso da meta de vendas" value={Math.min(progress, 100)} max={100} />
            <span className="numeric">{progress}%</span><span> da meta</span></div> : 'Meta ainda não configurada'}
        </Kpi>
        <Kpi label="Conversão de orçamentos" value={conversion + '%'} icon={Target} tone="tone-violet">
          <span className="numeric">{converted} de {plans.length}</span> orçamentos convertidos
        </Kpi>
        <Kpi label="Inadimplência" value={formatBRL(overdueTotal)} icon={CreditCard} tone="tone-amber">
          <span className="numeric">{overdue.length}</span> vencidos <span className="dot-separator">·</span> <span className="numeric">{pending.length}</span> em aberto
        </Kpi>
      </> : <>
        <Kpi label="Retornos próximos" value={String(returns.length)} icon={RotateCcw} tone="tone-blue">Vencidos e próximos 7 dias</Kpi>
        <Kpi label="Consultas concluídas" value={String(activeAppointments.filter(({ status }) => status === 'concluido').length)} icon={CalendarCheck2} tone="tone-violet">Atendimentos finalizados hoje</Kpi>
        <Kpi label="Fila de espera" value={String(state.waitlist.length)} icon={UsersRound} tone="tone-amber">Pacientes aguardando encaixe</Kpi>
      </>}
    </div>
    <div className="dashboard-grid">
      {admin ? <FinanceChart state={state} today={today} /> : <AgendaChart appointments={dayAppointments} />}
      <section className="panel today-panel">
        <div className="section-head"><div><h2>Próximos atendimentos</h2><p>Consultas de hoje</p></div>
          <button type="button" className="text-button" onClick={() => onAgenda()}>Ver agenda <ArrowRight size={15} /></button>
        </div>
        {upcoming.length === 0 && <p className="empty-copy">Nenhum atendimento em aberto para hoje.</p>}
        <div className="today-list">
          {upcoming.slice(0, 5).map((appointment) => {
            const patient = state.patients.find(({ id }) => id === appointment.patientId)
            const dentist = state.dentists.find(({ id }) => id === appointment.dentistId)
            return <div className="today-row" key={appointment.id}>
              <time className="numeric today-time" dateTime={appointment.startTime}>{appointment.startTime}</time>
              <button type="button" className="patient-link" onClick={() => patient && onPatient(patient.id)} disabled={!patient}>
                <strong>{patient?.name ?? 'Paciente'}</strong><small>{appointmentTypes[appointment.type]} · {dentist?.name ?? appointment.chair}</small>
              </button>
              <StatusSelect status={appointment.status} onChange={(status) => onStatus(appointment.id, status)} />
            </div>
          })}
        </div>
      </section>
    </div>
    <section className="quick-section">
      <div className="section-title"><h2>Ações rápidas</h2></div>
      <div className="quick-grid">
        <article className="panel quick-panel">
          <div className="quick-heading"><span className="metric-icon tone-teal"><RotateCcw size={17} /></span><h3>Retornos e aniversários</h3></div>
          {!returns.length && !birthdays.length && <p className="empty-copy">Nenhum lembrete para os próximos 7 dias.</p>}
          {returns.slice(0, 3).map((patient) => {
            const href = whatsappHref(patient.phone, 'Olá, ' + patient.name.split(' ')[0] + '! Vamos marcar seu retorno na ' + state.clinic.name + '?')
            return <div className="quick-row" key={patient.id}><span className="avatar">{initials(patient.name)}</span>
              <button type="button" className="patient-link" onClick={() => onPatient(patient.id)}>
                <strong>{patient.name}</strong><small>Retorno · {formatDateBR(patient.returnDueDate ?? '')}</small>
              </button>
              {href && <a className="icon-button whats" href={href} target="_blank" rel="noreferrer" aria-label={'WhatsApp de ' + patient.name}><MessageCircle size={17} /></a>}
            </div>
          })}
          {birthdays.slice(0, 2).map(({ patient, birthday }) => {
            const href = whatsappHref(patient.phone, 'Olá, ' + patient.name.split(' ')[0] + '! A equipe da ' + state.clinic.name + ' deseja um feliz aniversário!')
            return <div className="quick-row" key={'birth-' + patient.id}><span className="avatar"><Cake size={16} /></span>
              <button type="button" className="patient-link" onClick={() => onPatient(patient.id)}>
                <strong>{patient.name}</strong><small>Aniversário · {formatDateBR(birthday).slice(0, 5)}</small>
              </button>
              {href && <a className="icon-button whats" href={href} target="_blank" rel="noreferrer" aria-label={'Enviar mensagem de aniversário para ' + patient.name}><MessageCircle size={17} /></a>}
            </div>
          })}
        </article>
        <article className="panel quick-panel">
          <div className="quick-heading"><span className="metric-icon tone-amber"><Package size={17} /></span><h3>Alertas de estoque</h3></div>
          {stockAlerts.length === 0 && <p className="empty-copy">Nenhum alerta de estoque.</p>}
          {stockAlerts.slice(0, 3).map((item) => <div className="quick-row" key={item.id}>
            <span className="bullet-warning" /><div className="patient-link">
              <strong>{item.name}</strong>
              <small>{[
                alerts.low.includes(item) ? item.quantity + ' ' + item.unit + ' · mínimo ' + item.minQuantity : '',
                alerts.expiring.includes(item) ? (item.expiresAt! < today ? 'Venceu em ' : 'Validade em ') + formatDateBR(item.expiresAt!) : '',
              ].filter(Boolean).join(' · ')}</small>
            </div>
          </div>)}
          <button type="button" className="text-button quick-action" onClick={onInventory}>Ver estoque <ArrowRight size={15} /></button>
        </article>
        <article className="panel quick-panel">
          <div className="quick-heading"><span className="metric-icon tone-blue"><Clock3 size={17} /></span><h3>Fila de espera</h3><span className="count-label numeric">{state.waitlist.length}</span></div>
          {state.waitlist.length === 0 && <p className="empty-copy">Nenhum paciente aguardando encaixe.</p>}
          {state.waitlist.slice(0, 3).map((entry) => <div className="quick-row" key={entry.id}>
            <span className="avatar">{initials(state.patients.find(({ id }) => id === entry.patientId)?.name ?? '')}</span>
            <span className="patient-link"><strong>{state.patients.find(({ id }) => id === entry.patientId)?.name ?? 'Paciente'}</strong>
              <small>{entry.preferredPeriod === 'manha' ? 'Manhã' : entry.preferredPeriod === 'tarde' ? 'Tarde' : 'Qualquer período'}</small></span>
          </div>)}
          <button type="button" className="text-button quick-action" onClick={() => onAgenda(true)}>Abrir fila de espera <ArrowRight size={15} /></button>
        </article>
      </div>
    </section>
  </div>
}

