import { useState } from 'react'
import { MessageCircle, Pencil, Clock3 } from 'lucide-react'
import type { Agenda } from './useAgenda'
import type { AppointmentV2, AppointmentStatusV2 } from '../../types/dentalFoundation'
import type { Result, VisitInput } from '../../hooks/useDentalStoreV2'
import {
  findNextAvailableSlots,
  checkSlotConflict,
  shiftDay,
  formatDateBR,
  calculateEndTime,
  atNoon,
} from '../../utils/dentalEngine'
import { addCalendarMonths, isCalendarDate } from '../../utils/format'
import { SlideOverDrawer, DeleteButton } from '../ui/SlideOverDrawer'
import { Alerts, PatientFields } from './PatientFields'
import { types, keys, durations, steps, statuses } from './config'

function Detail({ g, a, edit }: { g: Agenda; a: AppointmentV2; edit: () => void }) {
  const [ask, setAsk] = useState(false),
    [error, setError] = useState('')
  const close = () => g.setPanel(undefined)
  const p = g.patient(a.patientId),
    d = g.dentist(a.dentistId)
  function apply(result: Result) {
    setError(result.ok ? '' : (result.error ?? 'Revise os dados.'))
    return result.ok
  }
  const change = (status: AppointmentStatusV2) => apply(g.store.updateAppointmentStatus(a.id, status))
  const times: Partial<Record<AppointmentStatusV2, string | undefined>> = {
    sala_espera: a.arrivedAt,
    em_atendimento: a.startedAt,
    finalizado: a.finishedAt,
  }
  function follow(days: number) {
    const fromDate =
      days === 0 ? addCalendarMonths(atNoon(a.date), g.s.clinic.recallMonthsDefault) : shiftDay(a.date, days)
    const [slot] = findNextAvailableSlots(g.s.appointments, g.s.blocks, d, {
      fromDate,
      durationMinutes: a.durationMinutes,
      maxSuggestions: 1,
    })
    if (!slot) {
      setError('Sem horários nos próximos 7 dias a partir de ' + formatDateBR(fromDate) + '.')
      return
    }
    g.open({
      patientId: a.patientId,
      dentistId: d.id,
      date: slot.date,
      startTime: slot.startTime,
      procedureSummary: 'Retorno · ' + a.procedureSummary,
      durationMinutes: a.durationMinutes,
      type: 'retorno',
    })
  }
  return (
    <SlideOverDrawer
      title={'Consulta · ' + a.code}
      onClose={close}
      footer={
        <>
          <DeleteButton
            confirming={ask}
            onAsk={setAsk}
            onDelete={() => {
              if (apply(g.store.deleteAppointment(a.id))) {
                close()
                g.toast.notify('Consulta excluída.')
              }
            }}
          />
          <button className="btn" onClick={close}>
            Fechar
          </button>
          <button className="btn primary" onClick={edit}>
            <Pencil strokeWidth={1.75} />
            Editar
          </button>
        </>
      }
    >
      <section data-status={a.status}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold tracking-tight">{p.name}</h3>
          <span className="status">{statuses[a.status]}</span>
        </div>
        <p className="mt-1 font-mono text-xs text-zinc-500">
          {p.phone} · {p.insuranceName}
        </p>
        <p className="mt-4 flex items-center gap-2 font-mono">
          <Clock3 strokeWidth={1.75} />
          {formatDateBR(a.date)} · {a.startTime}–{calculateEndTime(a.startTime, a.durationMinutes)}
        </p>
        <p className="mt-1 text-zinc-500">
          {d.name} · {a.chairName}
        </p>
      </section>
      <Alerts g={g} id={p.id} />
      <button className="btn" onClick={() => g.openRecord(p.id)}>
        Abrir Prontuário 360°
      </button>
      <section>
        <p className="eyebrow">{types[a.type]}</p>
        <p className="mt-1 font-medium">{a.procedureSummary}</p>
        {a.notes && <p className="mt-1 whitespace-pre-wrap text-zinc-500">{a.notes}</p>}
      </section>
      <section className="border-y py-4">
        <p className="eyebrow mb-3">Fluxo clínico</p>
        {steps.map((status, i) => {
          const time = times[status]
          return (
            <button
              className="flow"
              key={status}
              disabled={status === a.status}
              data-done={i <= steps.findIndex((s) => s === a.status)}
              onClick={() => change(status)}
            >
              <i />
              {statuses[status]}
              <span className="ml-auto font-mono text-xs">
                {time
                  ? new Date(time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                  : ''}
              </span>
            </button>
          )
        })}
        <div className="mt-3 flex gap-2">
          {(['faltou', 'desmarcou'] as const).map((k) => (
            <button key={k} disabled={a.status === k} className="btn text-red-700" onClick={() => change(k)}>
              {statuses[k]}
            </button>
          ))}
        </div>
      </section>
      {error && <p className="alert critico">{error}</p>}
      <a
        className="btn"
        href={g.whatsapp(a)}
        target="_blank"
        rel="noreferrer"
        onClick={() => apply(g.store.toggleWhatsappConfirmed(a.id, true))}
      >
        <MessageCircle strokeWidth={1.75} />
        {a.whatsappConfirmed ? 'Abrir WhatsApp' : 'Confirmar via WhatsApp'}
      </a>
      <section>
        <p className="eyebrow mb-2">Agendar retorno</p>
        <div className="flex gap-2">
          {[15, 30, 0].map((n) => (
            <button key={n} className="btn font-mono" onClick={() => follow(n)}>
              {n
                ? '+' + n + ' dias'
                : '+' +
                  g.s.clinic.recallMonthsDefault +
                  (g.s.clinic.recallMonthsDefault === 1 ? ' mês' : ' meses')}
            </button>
          ))}
        </div>
      </section>
    </SlideOverDrawer>
  )
}
export function AppointmentDrawerV2({
  g,
  panel,
}: {
  g: Agenda
  panel: Extract<NonNullable<Agenda['panel']>, { kind: 'visit' }>
}) {
  const { initial, id, waitId } = panel
  const a = g.s.appointments.find((x) => x.id === id)
  const [editing, setEditing] = useState(!a)
  const [error, setError] = useState(''),
    [allow, setAllow] = useState(false)
  const [form, set] = useState<VisitInput>({
    patientId: '',
    dentistId: g.visible[0]!.id,
    date: g.date,
    startTime: g.visible[0]!.workStart,
    durationMinutes: g.s.clinic.defaultSlotMinutes,
    procedureSummary: '',
    notes: '',
    type: 'procedimento',
    ...initial,
  })
  function patch(p: Partial<VisitInput>) {
    set({ ...form, ...p })
    setError('')
    if (!('notes' in p)) setAllow(false)
  }
  const close = () => g.setPanel(undefined)
  if (a && !editing)
    return (
      <Detail
        g={g}
        a={a}
        edit={() => {
          setAllow(false)
          setError('')
          set({ ...a })
          setEditing(true)
        }}
      />
    )
  const d = g.dentist(form.dentistId)
  const slot = { ...form, ...(id ? { ignoreAppointmentId: id } : {}) }
  const others = g.s.appointments.filter((x) => x.id !== id)
  const valid = isCalendarDate(form.date) && !!form.startTime
  const changed =
    !a ||
    a.patientId !== form.patientId ||
    a.date !== form.date ||
    a.startTime !== form.startTime ||
    a.durationMinutes !== form.durationMinutes ||
    a.dentistId !== form.dentistId ||
    a.type !== form.type
  const clash = valid && changed && checkSlotConflict(others, g.s.blocks, slot)
  const block = clash && g.s.blocks.find((x) => checkSlotConflict([], [x], slot))
  const visit = clash && others.find((x) => checkSlotConflict([x], [], slot))
  const canAllow = g.office && form.type === 'urgencia' && !block
  const suggestions = clash
    ? findNextAvailableSlots(others, g.s.blocks, d, {
        fromDate: form.date,
        durationMinutes: form.durationMinutes,
        earliestTime: form.startTime,
      })
    : []
  function save() {
    const options = { allowOverbooking: allow && canAllow }
    const result = id
      ? g.store.updateAppointment(id, form, options)
      : waitId
        ? g.store.convertWaitlistToAppointment(waitId, form, options)
        : g.store.createAppointment(form, options)
    if (!result.ok) {
      setError(result.error ?? 'Revise os dados.')
      return
    }
    g.setDate(form.date)
    if (g.selected && form.dentistId !== g.selected) g.setFilter(form.dentistId)
    g.setStatus('')
    close()
    g.toast.notify(id ? 'Consulta atualizada.' : 'Consulta agendada.')
  }
  return (
    <SlideOverDrawer
      title={a ? 'Editar · ' + a.code : 'Novo agendamento'}
      onClose={close}
      footer={
        <>
          {error && <p className="alert critico w-full">{error}</p>}
          <button className="btn" onClick={() => (a ? setEditing(false) : close())}>
            Cancelar
          </button>
          <button form="visit" className="btn primary" disabled={clash && !allow}>
            {a ? 'Salvar alterações' : 'Agendar consulta'}
          </button>
        </>
      }
    >
      <PatientFields
        g={g}
        locked={!!waitId}
        id={form.patientId}
        select={(patientId) => patch({ patientId })}
      />
      <form
        id="visit"
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <label>
          Procedimento do catálogo
          <select
            value={g.s.catalog.find((x) => x.name === form.procedureSummary)?.id ?? ''}
            onChange={(e) => {
              const item = g.s.catalog.find((x) => x.id === e.target.value)
              patch({
                procedureSummary: item?.name ?? '',
                durationMinutes: item?.defaultDurationMinutes ?? form.durationMinutes,
              })
            }}
          >
            <option value="">Personalizado</option>
            {g.s.catalog
              .filter((x) => x.active)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} · {x.defaultDurationMinutes} min
                </option>
              ))}
          </select>
        </label>
        <label>
          Resumo do procedimento
          <input
            required
            value={form.procedureSummary}
            onChange={(e) => patch({ procedureSummary: e.target.value })}
          />
        </label>
        <label>
          Dentista e consultório
          <select disabled={!g.office} value={d.id} onChange={(e) => patch({ dentistId: e.target.value })}>
            {g.dentists.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {x.chairName}
              </option>
            ))}
          </select>
        </label>
        <div className="fields">
          <label>
            Tipo
            <select
              value={form.type}
              onChange={(e) => {
                const type = keys(types).find((t) => t === e.target.value)
                if (type) patch({ type })
              }}
            >
              {keys(types).map((k) => (
                <option key={k} value={k}>
                  {types[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Data
            <input required type="date" value={form.date} onChange={(e) => patch({ date: e.target.value })} />
          </label>
        </div>
        <div className="fields">
          <label>
            Início
            <input
              type="time"
              required
              value={form.startTime}
              onChange={(e) => patch({ startTime: e.target.value })}
            />
          </label>
          <label>
            Duração
            <select
              className="font-mono"
              value={form.durationMinutes}
              onChange={(e) => patch({ durationMinutes: Number(e.target.value) })}
            >
              {[...new Set([...durations, form.durationMinutes])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option value={n} key={n}>
                    {n} min
                  </option>
                ))}
            </select>
          </label>
        </div>
        {clash && (
          <section className="alert atencao space-y-2">
            <p>
              Conflito com{' '}
              {block
                ? block.reason
                : visit
                  ? visit.code + ' · ' + g.patient(visit.patientId).name
                  : 'outro horário'}{' '}
              às {block ? block.startTime : visit ? visit.startTime : ''}.
            </p>
            {suggestions.length ? (
              <div className="flex flex-wrap gap-1">
                {suggestions.map((s) => (
                  <button
                    type="button"
                    className="btn font-mono"
                    key={s.label}
                    onClick={() => patch({ date: s.date, startTime: s.startTime })}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            ) : (
              <p>Nenhuma vaga nos próximos 7 dias. Altere a data.</p>
            )}
            {canAllow && (
              <label className="check">
                <input type="checkbox" checked={allow} onChange={(e) => setAllow(e.target.checked)} />
                Autorizar encaixe sobreposto (Urgência)
              </label>
            )}
          </section>
        )}
        <label>
          Observações
          <textarea rows={3} value={form.notes ?? ''} onChange={(e) => patch({ notes: e.target.value })} />
        </label>
      </form>
    </SlideOverDrawer>
  )
}
