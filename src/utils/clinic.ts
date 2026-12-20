import type { Appointment, DentalState, Patient, ScheduleBlock } from '../types/dental'
import { formatDateBR, localDateISO, timeToMinutes } from './format'

export const appointmentStatuses = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  em_atendimento: 'Em atendimento',
  concluido: 'Concluído',
  faltou: 'Faltou',
  cancelado: 'Cancelado',
} satisfies Record<Appointment['status'], string>

export const appointmentTypes = {
  avaliacao: 'Avaliação',
  procedimento: 'Procedimento',
  retorno: 'Retorno',
  urgencia: 'Urgência',
} satisfies Record<Appointment['type'], string>

export function shiftDate(value: string, days: number): string {
  const date = new Date(value + 'T12:00:00')
  date.setDate(date.getDate() + days)
  return localDateISO(date)
}

export function weekStart(value: string): string {
  const date = new Date(value + 'T12:00:00')
  return shiftDate(value, -((date.getDay() + 6) % 7))
}

export function formatTime(minutes: number): string {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
}

export function overlapsBlock(block: ScheduleBlock, appointment: Appointment): boolean {
  if (appointment.status === 'cancelado' || appointment.date !== block.date) return false
  const hasScope = Boolean(block.dentistId || block.chair)
  if (hasScope && block.dentistId !== appointment.dentistId && block.chair !== appointment.chair) return false
  const start = timeToMinutes(appointment.startTime)
  return start < timeToMinutes(block.endTime) && start + appointment.durationMinutes > timeToMinutes(block.startTime)
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts.at(-1)?.[0] ?? '' : '')).toUpperCase()
}

export function foldText(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

export function whatsappHref(phone: string, message: string): string | undefined {
  const digits = phone.replace(/\D/g, '')
  const number = digits.length === 10 || digits.length === 11 ? '55' + digits : digits
  if (!/^55\d{10,11}$/.test(number)) return undefined
  return 'https://wa.me/' + number + '?text=' + encodeURIComponent(message)
}

export function confirmationHref(patient: Patient | undefined, appointment: Appointment, dentist: string) {
  if (!patient) return undefined
  const message = 'Olá, ' + patient.name.split(' ')[0] + '! Podemos confirmar sua consulta na NVX Odonto em ' +
    formatDateBR(appointment.date) + ', às ' + appointment.startTime + ', com ' + dentist + '?'
  return whatsappHref(patient.phone, message)
}

export function inventoryAlerts(state: DentalState, today: string) {
  const threshold = shiftDate(today, 30)
  return {
    low: state.inventory.filter((item) => item.quantity < item.minQuantity),
    expiring: state.inventory.filter((item) => item.quantity > 0 && item.expiresAt && item.expiresAt <= threshold)
      .sort((a, b) => (a.expiresAt ?? '').localeCompare(b.expiresAt ?? '')),
  }
}

export function sessionDentist(state: DentalState) {
  return state.dentists.find(({ id }) => id === state.activeDentistId) ?? state.dentists[0]
}

export function isApprovedPlan(status: DentalState['treatmentPlans'][number]['status']): boolean {
  return status === 'aprovado' || status === 'em_andamento' || status === 'concluido'
}
