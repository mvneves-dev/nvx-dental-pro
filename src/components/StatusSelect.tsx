import { ChevronDown } from 'lucide-react'
import type { Appointment } from '../types/dental'
import { appointmentStatuses } from '../utils/clinic'

export function StatusSelect({ status, onChange }: {
  status: Appointment['status']
  onChange: (status: Appointment['status']) => void
}) {
  return <span className={'status-select status-' + status}>
    <span className="status-dot" />
    <select value={status} aria-label="Alterar status da consulta" onChange={(event) => {
      const next = event.target.value as Appointment['status']
      if (Object.hasOwn(appointmentStatuses, next)) onChange(next)
    }}>
      {Object.entries(appointmentStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
    <ChevronDown size={13} aria-hidden="true" />
  </span>
}
