import type { Appointment, TreatmentPlan } from '../types/dental'

const brlFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatBRL(value: number): string {
  return brlFormatter.format(value)
}

export function localDateISO(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function formatDateBR(isoDate: string): string {
  const day = isoDate.slice(0, 10)
  if (!isCalendarDate(day)) return ''
  if (isoDate.length > 10 && (!isoDate.includes('T') || !Number.isFinite(Date.parse(isoDate)))) {
    return ''
  }
  return `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`
}

export function calculateAge(birthDate: string, today = new Date()): number {
  if (!isCalendarDate(birthDate)) return 0
  const age = today.getFullYear() - Number(birthDate.slice(0, 4))
  const birthdayPending = localDateISO(today).slice(5) < birthDate.slice(5)
  return Math.max(0, age - Number(birthdayPending))
}

export function toCents(amount: number): number {
  // Corrige desvios binários em valores decimais como 1,005.
  const [coefficient, exponent = '0'] = amount.toString().split('e')
  return Math.round(Number(`${coefficient}e${Number(exponent) + 2}`))
}

export function calculatePlanTotals(plan: TreatmentPlan) {
  const subtotalCents = plan.items.reduce((total, item) => total + toCents(item.price), 0)
  const discountCents = Math.round(subtotalCents * (plan.discountPercent / 100))
  const netCents = subtotalCents - discountCents

  return {
    subtotal: subtotalCents / 100,
    discountAmount: discountCents / 100,
    netTotal: netCents / 100,
    installmentValue: Math.round(netCents / Math.max(1, plan.installments)) / 100,
  }
}

export function timeToMinutes(time: string): number {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return Number.NaN
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
}

export function hasAppointmentConflict(
  appointments: Appointment[],
  candidate: Omit<Appointment, 'id'>,
  ignoreId?: string,
  resource: 'dentistId' | 'chair' = 'dentistId',
): boolean {
  if (candidate.status === 'cancelado') return false

  const start = timeToMinutes(candidate.startTime)
  const end = start + candidate.durationMinutes
  return appointments.some((appointment) => {
    if (
      appointment.id === ignoreId ||
      appointment.status === 'cancelado' ||
      appointment[resource] !== candidate[resource] ||
      appointment.date !== candidate.date
    ) return false

    const existingStart = timeToMinutes(appointment.startTime)
    const existingEnd = existingStart + appointment.durationMinutes
    return start < existingEnd && existingStart < end
  })
}

export function generateId(prefix: string): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${prefix}-${suffix}`
}

export function addCalendarMonths(date: Date, months: number): string {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1, 12)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate()
  target.setDate(Math.min(date.getDate(), lastDay))
  return localDateISO(target)
}
