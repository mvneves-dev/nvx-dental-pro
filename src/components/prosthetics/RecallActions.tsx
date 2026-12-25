import type { PatientV2 } from '../../types/dentalFoundation'
import {
  calculateRecallDuePatients,
  buildWhatsAppRecallUrl,
  findNextAvailableSlots,
} from '../../utils/dentalEngine'
import type { Agenda } from '../agenda/useAgenda'
import { normalize } from '../agenda/config'
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
export function recallInfo(g: Agenda) {
  const active = g.s.patients.filter(
    (p) => p.active && (g.office || p.preferredDentistId === g.s.activeDentistId),
  )
  const dated = active
    .filter((p) => p.nextRecallDate)
    .sort((a, b) => a.nextRecallDate!.localeCompare(b.nextRecallDate!))
  const due = calculateRecallDuePatients(dated),
    catalog = g.s.catalog.filter((c) => c.active)
  const procedure =
    catalog.find((c) => normalize(c.name).includes('profilaxia')) ??
    catalog.find((c) => normalize(c.name).includes('avaliacao'))
  return {
    dated,
    missing: active.length - dated.length,
    late: due.filter((p) => p.nextRecallDate! < g.today),
    soon: due.filter((p) => p.nextRecallDate! >= g.today),
    procedure,
  }
}
export function RecallActions({ g, p, compact = false }: { g: Agenda; p: PatientV2; compact?: boolean }) {
  function schedule() {
    const d = g.dentists.find((d) => d.id === p.preferredDentistId) ?? g.dentists[0]!
    const { procedure } = recallInfo(g),
      durationMinutes = procedure?.defaultDurationMinutes ?? g.s.clinic.defaultSlotMinutes
    const [slot] = findNextAvailableSlots(g.s.appointments, g.s.blocks, d, {
      fromDate: g.today,
      earliestTime: new Date().toTimeString().slice(0, 8),
      durationMinutes,
      maxSuggestions: 1,
      searchDays: 30,
    })
    if (!slot) {
      g.toast.notify('Sem horário livre nos próximos 30 dias para ' + d.name + '.', 'warning')
      return
    }
    g.clear()
    g.setDate(slot.date)
    g.open({
      patientId: p.id,
      dentistId: d.id,
      date: slot.date,
      startTime: slot.startTime,
      durationMinutes,
      type: 'retorno',
      procedureSummary: procedure?.name ?? 'Retorno preventivo',
    })
  }
  return (
    <div className="inline-flex gap-1">
      <a
        className="btn"
        href={buildWhatsAppRecallUrl(p.phone, p.name, g.s.clinic.name)}
        target="_blank"
        rel="noopener noreferrer"
      >
        WhatsApp
      </a>
      <button className="btn" onClick={schedule}>
        {compact ? 'Agendar' : 'Agendar retorno'}
      </button>
      {!compact && (
        <button
          className="btn"
          onClick={() => g.toast.report(g.store.postponeRecall(p.id), 'Retorno adiado em seis meses.')}
        >
          +6 meses
        </button>
      )}
    </div>
  )
}
