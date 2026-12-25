import { AlertTriangle, Wallet, CheckCircle2 } from 'lucide-react'
import type { Agenda } from './useAgenda'
import type { AppointmentV2 } from '../../types/dentalFoundation'
export function PatientBadges({ g, a }: { g: Agenda; a: AppointmentV2 }) {
  const alerts = g.patient(a.patientId).anamnesisAlerts
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {alerts.length > 0 && (
        <span title={alerts.map((x) => x.label).join(' · ')}>
          <AlertTriangle
            aria-label="Alerta clínico"
            className={alerts.some((x) => x.severity === 'critico') ? 'text-red-600' : 'text-amber-600'}
            strokeWidth={1.75}
          />
        </span>
      )}
      {g.store.hasPendingBalance(a.patientId) && (
        <span title="Pendência financeira">
          <Wallet className="text-amber-600" strokeWidth={1.75} />
        </span>
      )}
      {a.whatsappConfirmed && (
        <span title="Confirmado pelo WhatsApp">
          <CheckCircle2 className="text-emerald-600" strokeWidth={1.75} />
        </span>
      )}
    </span>
  )
}
