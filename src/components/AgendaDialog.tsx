import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { X } from 'lucide-react'
import type { useDentalStore } from '../hooks/useDentalStore'
import { CHAIRS } from '../types/dental'
import type { Appointment, Chair, ScheduleBlock, WaitlistEntry } from '../types/dental'
import { appointmentStatuses, appointmentTypes } from '../utils/clinic'

export type AgendaModal =
  | { type: 'appointment'; date: string; appointment?: Appointment; dentistId?: string; chair?: Chair; entry?: WaitlistEntry; startTime?: string }
  | { type: 'block'; date: string; block?: ScheduleBlock }
  | { type: 'waitlist'; entry?: WaitlistEntry }

type Store = ReturnType<typeof useDentalStore>

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="form-field"><span>{label}</span>{children}</label>
}

function PatientOptions({ patients }: { patients: Store['state']['patients'] }) {
  return [...patients].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((patient) =>
    <option value={patient.id} key={patient.id}>{patient.name}</option>,
  )
}

export function AgendaDialog({ modal, store, onClose }: { modal: AgendaModal; store: Store; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [appointmentDate, setAppointmentDate] = useState(modal.type === 'appointment' || modal.type === 'block' ? modal.date : '')
  const { dentists, patients } = store.state

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  const appointment = modal.type === 'appointment' ? modal.appointment : undefined
  const block = modal.type === 'block' ? modal.block : undefined
  const entry = modal.type === 'appointment' || modal.type === 'waitlist' ? modal.entry : undefined
  const title = modal.type === 'appointment' ? (appointment ? 'Editar agendamento' : 'Novo agendamento') :
    modal.type === 'block' ? (block ? 'Editar bloqueio' : 'Bloquear horário') : (entry ? 'Editar encaixe' : 'Adicionar à fila de espera')
  const canDelete = Boolean(appointment || block || (modal.type === 'waitlist' && entry))

  function remove() {
    if (!confirmDelete) { setConfirmDelete(true); return }
    const result = appointment ? store.deleteAppointment(appointment.id) : block ? store.deleteScheduleBlock(block.id)
      : entry ? store.deleteWaitlistEntry(entry.id) : undefined
    if (result?.ok) onClose()
    else if (result) setError(result.error)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const field = (key: string) => String(data.get(key) ?? '')
    const dentistId = field('dentistId')
    const chair = field('chair') as Chair
    let result: { ok: true } | { ok: false; error: string }
    if (modal.type === 'appointment') {
      const input = {
        patientId: entry?.patientId ?? field('patientId'), dentistId, chair, date: field('date'),
        startTime: field('startTime'), durationMinutes: Number(field('durationMinutes')),
        type: field('type') as Appointment['type'], status: field('status') as Appointment['status'],
        notes: field('notes').trim(),
      }
      result = appointment ? store.updateAppointment(appointment.id, input) : store.createAppointment(input, entry?.id)
    } else if (modal.type === 'block') {
      result = store.saveScheduleBlock({
        ...(dentistId ? { dentistId } : {}), ...(chair ? { chair } : {}),
        date: field('date'), startTime: field('startTime'), endTime: field('endTime'), reason: field('reason').trim(),
      }, block?.id)
    } else {
      result = store.saveWaitlistEntry({
        patientId: field('patientId'), ...(dentistId ? { dentistId } : {}),
        preferredPeriod: field('preferredPeriod') as WaitlistEntry['preferredPeriod'], notes: field('notes').trim(),
      }, entry?.id)
    }
    if (result.ok) onClose()
    else setError(result.error)
  }

  return <dialog ref={ref} className="modal" aria-labelledby="agenda-dialog-title" onCancel={(event) => {
    event.preventDefault()
    onClose()
  }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <form onSubmit={submit} className="modal-body">
      <div className="modal-heading"><h2 id="agenda-dialog-title">{title}</h2>
        <button type="button" className="icon-button" aria-label="Fechar" onClick={onClose}><X size={20} /></button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-grid">
        {modal.type !== 'block' && <Field label="Paciente">
          <select name="patientId" required disabled={modal.type === 'appointment' && !!entry}
            defaultValue={appointment?.patientId ?? entry?.patientId ?? ''}>
            <option value="" disabled>Selecione o paciente</option><PatientOptions patients={patients} />
          </select>
        </Field>}
        <Field label="Dentista">
          <select name="dentistId" required={modal.type === 'appointment'} defaultValue={appointment?.dentistId ?? block?.dentistId ??
            entry?.dentistId ?? (modal.type === 'appointment' ? modal.dentistId ?? '' : '')}>
            <option value="" disabled={modal.type === 'appointment'}>{modal.type === 'appointment' ? 'Selecione o dentista' : 'Qualquer dentista'}</option>
            {dentists.map((dentist) => <option value={dentist.id} key={dentist.id}>{dentist.name}</option>)}
          </select>
        </Field>
        {modal.type !== 'waitlist' && <>
          <Field label="Data"><input className="numeric" name="date" type="date" required value={appointmentDate}
            onChange={(event) => setAppointmentDate(event.target.value)} /></Field>
          <Field label="Cadeira">
            <select name="chair" required={modal.type === 'appointment'}
              defaultValue={appointment?.chair ?? block?.chair ?? (modal.type === 'appointment' ? modal.chair ?? CHAIRS[0] : '')}>
              {modal.type === 'block' && <option value="">Qualquer cadeira</option>}
              {CHAIRS.map((chair) => <option key={chair}>{chair}</option>)}
            </select>
          </Field>
          <Field label="Horário inicial"><input className="numeric" name="startTime" type="time" required
            defaultValue={appointment?.startTime ?? block?.startTime ?? (modal.type === 'appointment' ? modal.startTime ?? (entry?.preferredPeriod === 'tarde' ? '14:00' : '09:00') : '12:00')} /></Field>
          {modal.type === 'block' ?
            <Field label="Horário final"><input className="numeric" name="endTime" type="time" required defaultValue={block?.endTime ?? '13:00'} /></Field> :
            <Field label="Duração em minutos"><input className="numeric" name="durationMinutes" type="number" min={1} max={1440}
              required defaultValue={appointment?.durationMinutes ?? 30} /></Field>}
        </>}
        {modal.type === 'appointment' && <>
          <Field label="Tipo de consulta">
            <select name="type" defaultValue={appointment?.type ?? 'avaliacao'}>
              {Object.entries(appointmentTypes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={appointment?.status ?? 'agendado'}>
              {Object.entries(appointmentStatuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </Field>
        </>}
        {modal.type === 'waitlist' && <Field label="Período de preferência">
          <select name="preferredPeriod" defaultValue={entry?.preferredPeriod ?? 'qualquer'}>
            <option value="qualquer">Qualquer período</option><option value="manha">Manhã</option><option value="tarde">Tarde</option>
          </select>
        </Field>}
        {modal.type === 'block' ?
          <label className="form-field wide"><span>Motivo do bloqueio</span><textarea required name="reason" rows={2} defaultValue={block?.reason} />
            <small>Selecione um dentista ou uma cadeira. Sem seleção, o bloqueio vale para toda a clínica.</small></label> :
          <label className="form-field wide"><span>Observações</span><textarea name="notes" rows={2} defaultValue={appointment?.notes ?? entry?.notes} /></label>}
      </div>
      <div className="modal-actions">
        {canDelete && <button type="button" className="button danger" onClick={remove}>{confirmDelete ? 'Confirmar exclusão' : 'Excluir'}</button>}
        <div><button type="button" className="button secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="button primary">Salvar</button></div>
      </div>
    </form>
  </dialog>
}
