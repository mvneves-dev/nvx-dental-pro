import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from 'recharts'
import { CalendarDays, ArrowUpRight } from 'lucide-react'
import {
  activeVisit,
  calculateDailyRevenueSeries,
  calculateDentistPayouts,
  calculateFinancialSummary,
  calculateOccupancyRate,
  transactionDay,
  formatBRL as money,
  formatDateBR as date,
  pipeline,
  shiftDay,
} from '../../utils/dentalEngine'
import { elapsed, percent, statuses } from '../agenda/config'
import { RecallActions, recallInfo } from '../prosthetics/RecallActions'
import { Strip, Dot, type View, type Metric } from '../ui/Operations'

type Point = { label: string; a: number; b?: number }
type Plot = { title: string; data: Point[]; first: string; second?: string; unit?: 'money' | 'percent' }
function CustomTooltip({
  active,
  label,
  payload,
  format,
}: {
  active?: boolean
  label?: string | number
  payload?: ReadonlyArray<{ name?: string | number; value?: unknown }>
  format: (n: number) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md bg-zinc-900 px-3 py-2 text-xs text-white shadow-sm">
      <p className="mb-1 text-zinc-400">{label}</p>
      {payload.map((x) => (
        <div key={x.name} className="flex justify-between gap-3">
          {x.name}
          <span className="font-mono tabular-nums">{format(Number(x.value))}</span>
        </div>
      ))}
    </div>
  )
}
function Chart({ title, data, first, second, unit }: Plot) {
  const format =
    unit === 'money' ? money : unit === 'percent' ? percent : (n: number) => n.toLocaleString('pt-BR')
  const color = unit === 'money' ? '#18181b' : '#10b981'
  return (
    <section className="surface min-w-0 p-4">
      <h2 className="font-semibold tracking-tight">{title}</h2>
      <div className="bar mt-1 mb-3 text-[11px] text-zinc-500">
        <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} />
        {first}
        {second && (
          <>
            <span className="ml-2 size-1.5 rounded-full bg-zinc-300" />
            {second}
          </>
        )}
      </div>
      <div className="h-52 min-w-0 font-mono tabular-nums">
        {data.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }} maxBarSize={36}>
              <CartesianGrid stroke="#d4d4d8" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#71717a' }}
                tickFormatter={(v: string) => (v.includes('/') && v.length === 10 ? v.slice(0, 5) : v)}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={unit === 'money' ? 64 : 40}
                tick={{ fontSize: 10, fill: '#71717a' }}
                tickFormatter={(n: number) =>
                  unit === 'money' ? 'R$ ' + n.toLocaleString('pt-BR', { notation: 'compact' }) : format(n)
                }
              />
              <Tooltip
                cursor={{ fill: '#d4d4d8', opacity: 0.2 }}
                content={<CustomTooltip format={format} />}
              />
              <Bar dataKey="a" name={first} fill={color} radius={[3, 3, 0, 0]} />
              {second && <Bar dataKey="b" name={second} fill="#d4d4d8" radius={[3, 3, 0, 0]} />}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="empty">Nenhum procedimento concluído.</p>
        )}
      </div>
    </section>
  )
}
export default function DashboardViewV2({ g }: View) {
  const { s, today } = g,
    day = s.appointments.filter((a) => a.date === today && activeVisit(a)),
    waiting = day.filter((a) => a.status === 'sala_espera')
  const visits = day
    .filter((a) => a.status !== 'finalizado')
    .sort(
      (a, b) =>
        Number(b.status === 'sala_espera') - Number(a.status === 'sala_espera') ||
        a.startTime.localeCompare(b.startTime),
    )
  const occupancy = (team = g.dentists) => calculateOccupancyRate(team, s.appointments, s.blocks, today)
  const late = s.transactions
    .filter((t) => t.kind === 'receita' && t.status === 'atrasado')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const { late: recalls } = recallInfo(g)
  const lab = s.labOrders
    .filter((l) => l.status === 'em_prova' || (l.status !== 'instalado' && l.expectedReturnDate < today))
    .sort((a, b) => a.expectedReturnDate.localeCompare(b.expectedReturnDate))
  let items: Metric[], left: Plot, right: Plot
  if (g.admin) {
    const month = s.transactions.filter((t) => transactionDay(t).startsWith(today.slice(0, 7))),
      summary = calculateFinancialSummary(month),
      plans = pipeline(s.treatmentPlans)
    const pending = calculateFinancialSummary(s.transactions.filter((t) => t.status === 'pendente')).pendente
    items = [
      [
        'Receita realizada no mês',
        money(summary.receitas),
        'A receber ' + money(pending) + ' · Atrasado ' + money(calculateFinancialSummary(late).pendente),
      ],
      [
        'Saldo líquido e margem',
        money(summary.saldo),
        summary.receitas
          ? percent(Math.round((1000 * summary.saldo) / summary.receitas) / 10) + ' de margem'
          : 'Sem receita no mês',
        summary.saldo < 0,
      ],
      [
        'Ocupação da agenda hoje',
        percent(occupancy()),
        day.length + ' consultas · ' + waiting.length + ' na espera',
      ],
      ['Conversão de orçamentos', percent(plans.conversion), money(plans.open) + ' em rascunho'],
    ]
    left = {
      title: 'Fluxo financeiro · últimos 14 dias',
      first: 'Receitas',
      second: 'Despesas',
      unit: 'money',
      data: calculateDailyRevenueSeries(s.transactions, 14).map((x) => ({
        label: x.label,
        a: x.receitas,
        b: x.despesas,
      })),
    }
    right = {
      title: 'Produção e repasse por dentista',
      first: 'Produção bruta',
      second: 'Repasse líquido',
      unit: 'money',
      data: calculateDentistPayouts(s.dentists, s.treatmentPlans).map((x) => ({
        label: x.dentistName,
        a: x.production,
        b: x.commission,
      })),
    }
  } else {
    left = {
      title: 'Consultas · últimos 7 dias',
      first: 'Finalizadas ou confirmadas',
      second: 'Agendadas ou faltas',
      data: Array.from({ length: 7 }, (_, i) => {
        const key = shiftDay(today, i - 6),
          list = s.appointments.filter((a) => a.date === key)
        return {
          label: date(key),
          a: list.filter((a) => ['finalizado', 'confirmado'].includes(a.status)).length,
          b: list.filter((a) => ['agendado', 'faltou'].includes(a.status)).length,
        }
      }),
    }
    if (!g.office) {
      const payout = calculateDentistPayouts(g.dentists, s.treatmentPlans)[0]!
      items = [
        [
          'Minhas consultas hoje',
          day.length,
          day.filter((a) => a.status === 'confirmado').length +
            ' confirmadas · ' +
            day.filter((a) => a.status === 'finalizado').length +
            ' finalizadas',
        ],
        ['Minha ocupação hoje', percent(occupancy()), g.dentists[0]!.chairName],
        ['Minha produção concluída', money(payout.production), payout.details.length + ' procedimentos'],
        [
          'Meu repasse estimado',
          money(payout.commission),
          percent(payout.commissionPercent) + ' sobre ' + money(payout.net),
        ],
      ]
      const categories = new Map<string, number>()
      for (const i of payout.details) {
        const key = s.catalog.find((c) => c.id === i.procedureId)?.category ?? 'Outros'
        categories.set(key, (categories.get(key) ?? 0) + 1)
      }
      right = {
        title: 'Procedimentos concluídos por categoria',
        first: 'Procedimentos',
        data: Array.from(categories, ([label, a]) => ({ label, a })),
      }
    } else {
      const due = s.transactions.filter((t) => t.dueDate === today && t.status !== 'pago').length
      items = [
        [
          'Consultas hoje',
          day.length,
          day.filter((a) => a.whatsappConfirmed).length + ' confirmadas via WhatsApp',
        ],
        [
          'Sala de espera agora',
          waiting.length,
          'Maior espera · ' + Math.max(0, ...waiting.map((a) => elapsed(a.arrivedAt))) + ' min',
        ],
        [
          'Fila de encaixe',
          s.waitlist.length,
          s.waitlist.filter((w) => w.priority === 'urgente').length + ' urgentes',
        ],
        [
          'Recebimentos pendentes / recall',
          due + late.length,
          due + ' hoje · ' + late.length + ' em atraso · ' + recalls.length + ' retornos vencidos',
        ],
      ]
      right = {
        title: 'Ocupação por consultório hoje',
        first: 'Ocupação',
        unit: 'percent',
        data: g.dentists.map((d) => ({ label: d.chairName, a: occupancy([d]) })),
      }
    }
  }
  return (
    <main className="clinic">
      <div className="bar">
        <h2 className="mr-auto text-base font-semibold tracking-tight">
          {s.clinic.name} <small className="ml-1 font-mono">{date(today)}</small>
        </h2>
        <button
          className="btn primary"
          onClick={() => {
            g.clear()
            g.jump(today)
          }}
        >
          <CalendarDays strokeWidth={1.75} />
          Ir para Super Agenda
        </button>
      </div>
      <Strip items={items} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Chart {...left} />
        <Chart {...right} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="surface min-w-0">
          <h2 className="border-b px-4 py-3 font-semibold tracking-tight">
            Operação da agenda hoje <span className="count">{visits.length}</span>
          </h2>
          <div className="max-h-96 divide-y overflow-auto">
            {visits.map((a) => {
              const wait = a.status === 'sala_espera'
              return (
                <div key={a.id} className="bar px-4 py-2.5">
                  <span className="font-mono text-xs">{a.startTime}</span>
                  <div className="mr-auto">
                    <b>{g.patient(a.patientId).name}</b>
                    <small className="block">
                      {a.chairName} · {a.procedureSummary}
                    </small>
                  </div>
                  <Dot
                    label={wait ? elapsed(a.arrivedAt) + ' min na espera' : statuses[a.status]}
                    tone={
                      wait ? 'bg-amber-500' : a.status === 'em_atendimento' ? 'bg-emerald-500' : 'bg-zinc-400'
                    }
                  />
                  {wait ? (
                    <button
                      className="btn primary"
                      onClick={() =>
                        g.toast.report(
                          g.store.updateAppointmentStatus(a.id, 'em_atendimento'),
                          'Atendimento iniciado.',
                        )
                      }
                    >
                      Chamar p/ cadeira
                    </button>
                  ) : (
                    <button className="btn" onClick={() => g.inspect(a)}>
                      Abrir
                    </button>
                  )}
                </div>
              )
            })}
            {!visits.length && <p className="empty">Nenhuma consulta ativa hoje.</p>}
          </div>
        </section>
        <section className="surface min-w-0">
          <h2 className="border-b px-4 py-3 font-semibold tracking-tight">Alertas prioritários da clínica</h2>
          <div className="max-h-96 space-y-2 overflow-auto p-4">
            <h3 className="eyebrow">Próteses atrasadas ou em prova · {lab.length}</h3>
            {lab.map((l) => (
              <button
                className="bar w-full rounded py-1 text-left hover:bg-zinc-50"
                key={l.id}
                onClick={() => g.locate('lab', l.code)}
              >
                {g.patient(l.patientId).name} · {l.workType}
                <span className="ml-auto font-mono text-xs">
                  {l.expectedReturnDate < today ? 'Atrasado' : 'Em prova'} · {date(l.expectedReturnDate)}
                </span>
                <ArrowUpRight strokeWidth={1.75} />
              </button>
            ))}
            <h3 className="eyebrow border-t pt-3">Retornos vencidos · {recalls.length}</h3>
            {recalls.slice(0, 5).map((p) => (
              <div className="bar" key={p.id}>
                <div className="mr-auto">
                  {p.name}
                  <small className="block font-mono">{date(p.nextRecallDate!)}</small>
                </div>
                <RecallActions g={g} p={p} compact />
              </div>
            ))}
            {g.office && (
              <>
                <h3 className="eyebrow border-t pt-3">Parcelas em atraso · {late.length}</h3>
                {late.map((t) => (
                  <button
                    className="bar w-full rounded py-1 text-left hover:bg-zinc-50"
                    key={t.id}
                    onClick={() => g.locate('finance', t.code)}
                  >
                    {t.patientId ? g.patient(t.patientId).name : t.description}
                    <span className="ml-auto font-mono text-xs text-red-600">{money(t.amount)}</span>
                    Financeiro
                    <ArrowUpRight strokeWidth={1.75} />
                  </button>
                ))}
              </>
            )}
            {!lab.length && !recalls.length && !late.length && (
              <p className="empty">Nenhum alerta pendente.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
