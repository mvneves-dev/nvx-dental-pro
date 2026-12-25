import { useState, useEffect } from 'react'
import { Plus, X, MessageCircle, Clock3, Trash2 } from 'lucide-react'
import {
  findNextAvailableSlots,
  formatTimeDiffMinutes,
  formatDateBR,
  activeVisit,
  minutesToTime,
} from '../../utils/dentalEngine'
import type { WaitlistEntryV2 } from '../../types/dentalFoundation'
import { elapsed, urgency, keys } from './config'
import type { Agenda } from './useAgenda'
import { InlineToast } from '../ui/InlineToast'
import { Modal } from '../ui/SlideOverDrawer'
import { PatientBadges } from './PatientBadges'
const periods = { manha: 'Manhã', tarde: 'Tarde', qualquer: 'Qualquer período' }
function AddEntry({ g }: { g: Agenda }) {
  const [expanded, set] = useState(false)
  return expanded ? (
    <form
      className="editor space-y-2 border-b bg-zinc-50 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget),
          read = (k: string) => String(data.get(k) ?? '')
        const dentistId = read('dentist')
        if (
          g.toast.report(
            g.store.addWaitlistEntry({
              patientId: read('patient'),
              ...(dentistId ? { dentistId } : {}),
              procedureSummary: read('service'),
              preferredPeriod: keys(periods).find((k) => k === read('period')) ?? 'qualquer',
              priority: read('urgent') ? 'urgente' : 'normal',
            }),
            'Paciente adicionado à fila.',
          )
        )
          set(false)
      }}
    >
      <select required aria-label="Paciente" name="patient">
        <option value="">Selecione o paciente</option>
        {g.s.patients
          .filter((p) => p.active)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
      </select>
      <select aria-label="Dentista" name="dentist" defaultValue={g.selected}>
        <option value="">Qualquer dentista</option>
        {g.dentists.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
      <select name="service" aria-label="Procedimento">
        {g.s.catalog
          .filter((p) => p.active)
          .map((p) => (
            <option key={p.id}>{p.name}</option>
          ))}
      </select>
      <select name="period" aria-label="Período">
        {keys(periods).map((k) => (
          <option key={k} value={k}>
            {periods[k]}
          </option>
        ))}
      </select>
      <label className="check">
        <input name="urgent" type="checkbox" />
        Urgente
      </label>
      <div className="flex gap-2">
        <button type="button" className="btn" onClick={() => set(false)}>
          Cancelar
        </button>
        <button className="btn primary">Adicionar à fila</button>
      </div>
    </form>
  ) : (
    <button className="btn m-3" onClick={() => set(true)}>
      <Plus strokeWidth={1.75} />
      Adicionar à fila
    </button>
  )
}
function Entry({ g, w }: { g: Agenda; w: WaitlistEntryV2 }) {
  const [ask, set] = useState(false)
  const durationMinutes = g.s.catalog.find((x) => x.name === w.procedureSummary)?.defaultDurationMinutes ?? 30
  const earliestTime =
    g.now.toTimeString().slice(0, 5) === '23:59'
      ? '24:00'
      : minutesToTime(g.now.getHours() * 60 + g.now.getMinutes() + 1)
  const slot = g.visible
    .filter((d) => !w.dentistId || w.dentistId === d.id)
    .flatMap((d) =>
      findNextAvailableSlots(g.all, g.s.blocks, d, {
        fromDate: g.today,
        durationMinutes,
        period: w.preferredPeriod,
        earliestTime,
        maxSuggestions: 1,
      }).map((s) => ({ ...s, d })),
    )
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))[0]
  function book() {
    g.open(
      {
        patientId: w.patientId,
        procedureSummary: w.procedureSummary,
        durationMinutes,
        type: w.priority === 'urgente' ? 'urgencia' : 'procedimento',
        dentistId: slot?.d.id ?? w.dentistId ?? g.visible[0]!.id,
        date: slot?.date ?? g.today,
        startTime: slot?.startTime ?? '',
      },
      w.id,
    )
  }
  return (
    <section className="space-y-2 border-t p-3">
      <div className="flex items-center justify-between gap-2">
        <b>{g.patient(w.patientId).name}</b>
        {w.priority === 'urgente' && <span className="text-xs text-red-600">Urgente</span>}
      </div>
      <small>
        {w.procedureSummary} · {periods[w.preferredPeriod]}
      </small>
      {slot ? (
        <button
          className="flex items-center gap-1 rounded bg-emerald-50 px-2 py-1 text-left text-[11px] text-emerald-800"
          onClick={book}
        >
          <Clock3 strokeWidth={1.75} />
          Livre {slot.date === g.today ? 'hoje' : formatDateBR(slot.date)} {slot.startTime} · {slot.d.name}
        </button>
      ) : (
        <small>Sem vaga neste período nos próximos 7 dias.</small>
      )}
      <div className="flex justify-between">
        <button className="btn" onClick={book}>
          Encaixar
        </button>
        {g.office &&
          (ask ? (
            <div>
              <button
                className="btn text-red-700"
                onClick={() =>
                  g.toast.report(g.store.removeWaitlistEntry(w.id), 'Paciente removido da fila.')
                }
              >
                Remover
              </button>
              <button className="btn" onClick={() => set(false)}>
                Manter
              </button>
            </div>
          ) : (
            <button className="icon" title="Remover da fila" onClick={() => set(true)}>
              <Trash2 strokeWidth={1.75} />
            </button>
          ))}
      </div>
    </section>
  )
}
export function AgendaOperationalRail({ g }: { g: Agenda }) {
  const [tab, set] = useState(0)
  const [compact, setCompact] = useState(() => window.innerWidth < 1280)
  useEffect(() => {
    const resize = () => setCompact(window.innerWidth < 1280)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const close = () => g.setRail(false)
  const today = g.all.filter((a) => a.date === g.today && activeVisit(a))
  const tabs = [
    ['Espera', g.waiting.length],
    ['Encaixes', g.queue.length],
    ['Confirmações', g.radar.length],
  ]
  const current = tabs[tab]?.[0] ?? 'Espera'
  const empty =
    current === 'Espera' ? !g.waiting.length : current === 'Encaixes' ? !g.queue.length : !g.radar.length
  const body = (
    <aside className="surface flex h-full w-80 max-w-full shrink-0 flex-col overflow-hidden">
      <header className="flex items-center justify-between px-3 pt-1">
        <h2 className="font-semibold tracking-tight">Painel operacional</h2>
        <button className="icon" title="Fechar painel" onClick={close}>
          <X strokeWidth={1.75} />
        </button>
      </header>
      <div className="flex justify-around border-b px-1">
        {tabs.map(([name, n], i) => (
          <button
            key={name}
            className={
              'flex h-9 items-center gap-1 border-b-2 text-[11px] font-medium ' +
              (current === name ? 'border-zinc-900' : 'border-transparent text-zinc-500')
            }
            onClick={() => set(i)}
          >
            {name}
            <span className="count">{n}</span>
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {current === 'Espera' &&
          g.waiting.map((a) => {
            const p = g.patient(a.patientId),
              d = g.dentist(a.dentistId)
            return (
              <section key={a.id} className="space-y-2.5 border-b p-3.5">
                <div className="flex items-center justify-between gap-1">
                  <button className="text-left font-semibold hover:underline" onClick={() => g.inspect(a)}>
                    {p.name}
                  </button>
                  <span className={'shrink-0 font-mono text-xs ' + urgency(elapsed(a.arrivedAt))}>
                    {a.arrivedAt ? formatTimeDiffMinutes(a.arrivedAt) : '—'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <i className="size-1.5 rounded-full" style={{ background: d.color }} />
                  {d.name} · {a.chairName}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs">{a.startTime}</span>
                  <small>{a.procedureSummary}</small>
                </div>
                {p.anamnesisAlerts.map((x) => (
                  <p key={x.id} className={'alert ' + x.severity}>
                    {x.label}
                  </p>
                ))}
                <div className="flex items-center justify-between">
                  <button
                    className="btn"
                    onClick={() =>
                      g.toast.report(
                        g.store.updateAppointmentStatus(a.id, 'em_atendimento'),
                        'Atendimento iniciado.',
                      )
                    }
                  >
                    Chamar p/ cadeira
                  </button>
                  <PatientBadges g={g} a={a} />
                </div>
              </section>
            )
          })}
        {current === 'Encaixes' && (
          <>
            {g.office && <AddEntry g={g} />}
            {g.queue.map((w) => (
              <Entry key={w.id} g={g} w={w} />
            ))}
          </>
        )}
        {current === 'Confirmações' && (
          <>
            <p className="border-b bg-zinc-50 p-3 text-xs">
              Hoje ·{' '}
              <span className="font-mono">
                {today.filter((a) => a.whatsappConfirmed || a.status === 'confirmado').length} de{' '}
                {today.length}
              </span>{' '}
              confirmadas
            </p>
            {g.radar.map((a) => (
              <section className="space-y-2 border-b p-3" key={a.id}>
                <button className="font-semibold" onClick={() => g.inspect(a)}>
                  {g.patient(a.patientId).name}
                </button>
                <small>
                  {a.date === g.today ? 'Hoje' : 'Amanhã'} · {a.startTime} · {g.dentist(a.dentistId).name}
                </small>
                <div className="flex gap-2">
                  <a className="btn" href={g.whatsapp(a)} target="_blank" rel="noreferrer">
                    <MessageCircle strokeWidth={1.75} />
                    WhatsApp
                  </a>
                  <button
                    className="btn primary"
                    onClick={() =>
                      g.toast.report(g.store.toggleWhatsappConfirmed(a.id, true), 'Consulta confirmada.')
                    }
                  >
                    Confirmar
                  </button>
                </div>
              </section>
            ))}
          </>
        )}
        {empty && (
          <p className="empty">
            {current === 'Espera'
              ? 'Nenhum paciente aguardando nesta data.'
              : current === 'Encaixes'
                ? 'Nenhum paciente na fila.'
                : 'Nenhuma confirmação pendente para hoje ou amanhã.'}
          </p>
        )}
      </div>
    </aside>
  )
  if (compact)
    return (
      <Modal title="Painel operacional" className="sheet max-w-80" onClose={close}>
        {body}
        <InlineToast {...g.toast}/>
      </Modal>
    )
  return body
}
