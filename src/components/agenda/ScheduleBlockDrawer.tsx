import { useState } from 'react'
import { DeleteButton, SlideOverDrawer } from '../ui/SlideOverDrawer'
import { categories, keys } from './config'
import type { Agenda } from './useAgenda'
import type { ScheduleBlockV2 } from '../../types/dentalFoundation'
import { checkSlotConflict } from '../../utils/dentalEngine'
export function ScheduleBlockDrawer({ g, initial: b }: { g: Agenda; initial: Partial<ScheduleBlockV2> }) {
  const [form, set] = useState<Omit<ScheduleBlockV2, 'id'>>({
    dentistId: g.visible[0]!.id,
    date: g.date,
    startTime: '12:00',
    durationMinutes: 60,
    category: 'almoco',
    reason: categories.almoco,
    ...b,
  })
  const [all, setAll] = useState(false),
    [ask, setAsk] = useState(false),
    [error, setError] = useState('')
  const close = () => g.setPanel(undefined)
  const clash = g.dentists.find(
    (d) =>
      (all || d.id === form.dentistId) &&
      checkSlotConflict(g.s.appointments, g.s.blocks, {
        ...form,
        dentistId: d.id,
        ...(b.id ? { ignoreBlockId: b.id } : {}),
      }),
  )
  function save(remove = false) {
    const result = b.id
      ? remove
        ? g.store.deleteScheduleBlock(b.id)
        : g.store.updateScheduleBlock(b.id, form)
      : g.store.createScheduleBlock(form, all)
    if (!result.ok) {
      setError(result.error ?? 'Revise os dados.')
      return
    }
    g.toast.notify(remove ? 'Bloqueio excluído.' : 'Bloqueio salvo.')
    close()
  }
  return (
    <SlideOverDrawer
      title={b.id ? 'Editar bloqueio' : 'Novo bloqueio'}
      onClose={close}
      footer={
        <>
          {error && <p className="alert critico w-full">{error}</p>}
          {b.id && <DeleteButton confirming={ask} onAsk={setAsk} onDelete={() => save(true)} />}
          <button className="btn" onClick={close}>
            Cancelar
          </button>
          <button className="btn primary" form="block" disabled={!!clash}>
            Salvar bloqueio
          </button>
        </>
      }
    >
      <form
        id="block"
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <label>
          Dentista
          <select
            value={form.dentistId}
            disabled={all || !g.office}
            onChange={(e) => set({ ...form, dentistId: e.target.value })}
          >
            {g.dentists.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · {d.chairName}
              </option>
            ))}
          </select>
        </label>
        {g.office && !b.id && (
          <label className="check">
            <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
            Aplicar a todos os dentistas ativos
          </label>
        )}
        <label>
          Categoria
          <select
            value={form.category}
            onChange={(e) => {
              const category = keys(categories).find((k) => k === e.target.value)
              if (category) set({ ...form, category, reason: categories[category] })
            }}
          >
            {keys(categories).map((k) => (
              <option key={k} value={k}>
                {categories[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Motivo
          <input required value={form.reason} onChange={(e) => set({ ...form, reason: e.target.value })} />
        </label>
        <div className="fields">
          <label>
            Data
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => set({ ...form, date: e.target.value })}
            />
          </label>
          <label>
            Início
            <input
              type="time"
              required
              value={form.startTime}
              onChange={(e) => set({ ...form, startTime: e.target.value })}
            />
          </label>
          <label>
            Duração (min)
            <input
              type="number"
              min={15}
              max={780}
              step={15}
              required
              value={form.durationMinutes || ''}
              onChange={(e) => set({ ...form, durationMinutes: Number(e.target.value) })}
            />
          </label>
        </div>
        {clash && (
          <p className="alert critico">
            Horário indisponível para {clash.name}. Ajuste o início ou a duração.
          </p>
        )}
      </form>
    </SlideOverDrawer>
  )
}
