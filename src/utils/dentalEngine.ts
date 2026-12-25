import type {
  AppointmentV2,
  DentistV2,
  FinancialTransactionV2,
  PatientV2,
  ScheduleBlockV2,
  TreatmentPlanV2,
} from '../types/dentalFoundation'

export const formatBRL = (value: number): string =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
export const formatDateBR = (value: string): string => {
  const date = new Date(`${value.slice(0, 10)}T12:00:00`)
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('pt-BR').format(date)
}
export const formatTimeDiffMinutes = (isoTime: string): string => {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(isoTime)) / 60000))
  return minutes < 60 ? `há ${minutes} min` : `há ${Math.floor(minutes / 60)} h`
}
export const generateId = (prefix = 'id'): string => `${prefix}-${globalThis.crypto.randomUUID()}`
export const timeToMinutes = (time: string): number => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time)
  return match ? Number(match[1]) * 60 + Number(match[2]) : Number.NaN
}
export const minutesToTime = (minutes: number): string =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
export const calculateEndTime = (start: string, duration: number): string =>
  minutesToTime(timeToMinutes(start) + duration)
const wa = (phone: string, message: string): string =>
  `https://wa.me/55${phone.replace(/\D/g, '').replace(/^55/, '')}?text=${encodeURIComponent(message)}`
export const buildWhatsAppConfirmUrl = (
  phone: string,
  patient: string,
  clinic: string,
  date: string,
  start: string,
  dentist: string,
): string =>
  wa(
    phone,
    `Olá, ${patient}. Confirmamos sua consulta na ${clinic} em ${formatDateBR(date)}, às ${start}, com ${dentist}.`,
  )
export const buildWhatsAppRecallUrl = (phone: string, patient: string, clinic: string): string =>
  wa(phone, `Olá, ${patient}. A ${clinic} gostaria de agendar seu retorno preventivo.`)
export function checkSlotConflict(
  appointments: AppointmentV2[],
  blocks: ScheduleBlockV2[],
  slot: {
    dentistId: string
    date: string
    startTime: string
    durationMinutes: number
    ignoreAppointmentId?: string
    ignoreBlockId?: string
  },
): boolean {
  const start = timeToMinutes(slot.startTime),
    end = start + slot.durationMinutes
  if (!Number.isFinite(start) || slot.durationMinutes <= 0) return true
  return (
    appointments.some(
      (a) =>
        a.id !== slot.ignoreAppointmentId &&
        a.dentistId === slot.dentistId &&
        a.date === slot.date &&
        !['finalizado', 'faltou', 'desmarcou'].includes(a.status) &&
        start < timeToMinutes(a.startTime) + a.durationMinutes &&
        timeToMinutes(a.startTime) < end,
    ) ||
    blocks.some(
      (b) =>
        b.id !== slot.ignoreBlockId &&
        b.dentistId === slot.dentistId &&
        b.date === slot.date &&
        start < timeToMinutes(b.startTime) + b.durationMinutes &&
        timeToMinutes(b.startTime) < end,
    )
  )
}
export function calculateDentistPayouts(dentists: DentistV2[], plans: TreatmentPlanV2[]) {
  return dentists.map((d) => {
    const items = plans
      .flatMap((p) => p.items.map((i) => ({ ...i, patientId: p.patientId })))
      .filter((i) => i.dentistId === d.id && i.status === 'concluido')
    let accrued = 0
    const details = items.map((i) => {
      const previous = Math.round(accrued)
      accrued += ((Math.round(i.price * 100) - Math.round(i.labCost * 100)) * d.commissionPercent) / 100
      return { ...i, payout: (Math.round(accrued) - previous) / 100 }
    })
    const production = items.reduce((s, i) => s + i.price, 0),
      labCost = items.reduce((s, i) => s + i.labCost, 0),
      net = production - labCost
    return {
      dentistId: d.id,
      dentistName: d.name,
      production,
      labCost,
      net,
      commission: Math.round(accrued) / 100,
      commissionPercent: d.commissionPercent,
      details,
    }
  })
}
export function calculateFinancialSummary(rows: FinancialTransactionV2[]) {
  const receitas = rows
      .filter((t) => t.kind === 'receita' && t.status === 'pago')
      .reduce((s, t) => s + t.amount, 0),
    despesas = rows
      .filter((t) => t.kind === 'despesa' && t.status === 'pago')
      .reduce((s, t) => s + t.amount, 0),
    pendente = rows
      .filter((t) => t.kind === 'receita' && t.status !== 'pago')
      .reduce((s, t) => s + t.amount, 0)
  return { receitas, despesas, pendente, saldo: receitas - despesas }
}
export function calculateDailyRevenueSeries(rows: FinancialTransactionV2[], daysCount = 30) {
  const today = new Date()
  return Array.from({ length: daysCount }, (_, i) => {
    const date = new Date(today)
    date.setDate(date.getDate() - daysCount + 1 + i)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return {
      date: key,
      label: formatDateBR(key),
      ...calculateFinancialSummary(rows.filter((t) => transactionDay(t) === key)),
    }
  })
}
export const calculateRecallDuePatients = (patients: PatientV2[]): PatientV2[] => {
  const limit = new Date()
  limit.setDate(limit.getDate() + 30)
  const until = localDateISO(limit)
  return patients.filter((p) => p.active && !!p.nextRecallDate && p.nextRecallDate <= until)
}
export const getPatientPendingBalance = (id: string, rows: FinancialTransactionV2[]): number =>
  rows
    .filter((t) => t.patientId === id && t.kind === 'receita' && t.status !== 'pago')
    .reduce((s, t) => s + t.amount, 0)

import { localDateISO, isCalendarDate } from './format'

export const atNoon = (day: string) => new Date(day + 'T12:00:00')
export function shiftDay(day: string, offset: number) {
  const date = atNoon(day)
  date.setDate(date.getDate() + offset)
  return localDateISO(date)
}
export const monday = (date: string) => shiftDay(date, -((atNoon(date).getDay() + 6) % 7))
export const activeVisit = (a: AppointmentV2) => a.status !== 'faltou' && a.status !== 'desmarcou'

export function findNextAvailableSlots(
  appointments: AppointmentV2[],
  blocks: ScheduleBlockV2[],
  dentist: DentistV2,
  {
    fromDate,
    durationMinutes,
    maxSuggestions = 3,
    searchDays = 7,
    earliestTime = '00:00',
    period = 'qualquer',
  }: {
    fromDate: string
    durationMinutes: number
    maxSuggestions?: number
    searchDays?: number
    earliestTime?: string
    period?: import('../types/dentalFoundation').WaitlistEntryV2['preferredPeriod']
  },
) {
  const results: { date: string; startTime: string; endTime: string; label: string }[] = []
  if (
    !isCalendarDate(fromDate) ||
    !dentist.active ||
    dentist.slotDurationMinutes <= 0 ||
    !(durationMinutes > 0)
  )
    return results
  for (let i = 0; i < searchDays && results.length < maxSuggestions; i++) {
    const date = shiftDay(fromDate, i)
    if (atNoon(date).getDay() === 0) continue
    for (
      let t = timeToMinutes(dentist.workStart);
      t + durationMinutes <= timeToMinutes(dentist.workEnd) && results.length < maxSuggestions;
      t += dentist.slotDurationMinutes
    ) {
      const startTime = minutesToTime(t),
        endTime = minutesToTime(t + durationMinutes)
      if (
        (!i && startTime < earliestTime) ||
        (period === 'manha' && t >= 720) ||
        (period === 'tarde' && t < 720)
      )
        continue
      if (
        !checkSlotConflict(appointments, blocks, { date, startTime, durationMinutes, dentistId: dentist.id })
      )
        results.push({
          date,
          startTime,
          endTime,
          label: formatDateBR(date) + ' · ' + startTime + '–' + endTime,
        })
    }
  }
  return results
}

export function calculateOverlapColumns(
  items: Array<{ id: string; startMinutes: number; endMinutes: number }>,
) {
  const result: Record<string, { colIndex: number; colCount: number }> = Object.create(null)
  let ends: number[] = [],
    group: string[] = [],
    limit = -Infinity
  function flush() {
    for (const id of group) result[id]!.colCount = ends.length
    group = []
    ends = []
  }
  for (const row of [...items].sort(
    (a, b) => a.startMinutes - b.startMinutes || b.endMinutes - a.endMinutes || a.id.localeCompare(b.id),
  )) {
    if (row.startMinutes >= limit) flush()
    const free = ends.findIndex((t) => t <= row.startMinutes)
    const colIndex = free < 0 ? ends.length : free
    ends[colIndex] = row.endMinutes
    limit = Math.max(limit, row.endMinutes)
    group.push(row.id)
    result[row.id] = { colIndex, colCount: 1 }
  }
  flush()
  return result
}

export function calculateOccupancyRate(
  dentists: DentistV2[],
  appointments: AppointmentV2[],
  blocks: ScheduleBlockV2[],
  date: string,
) {
  let available = 0,
    occupied = 0
  for (const d of dentists.filter((d) => d.active)) {
    const start = timeToMinutes(d.workStart),
      end = timeToMinutes(d.workEnd)
    if (!(end > start)) continue
    // Um minuto de cadeira conta uma única vez, mesmo em encaixes simultâneos.
    const minutes = new Uint8Array(end - start)
    function mark(row: ScheduleBlockV2 | AppointmentV2, value: number) {
      if (row.dentistId !== d.id || row.date !== date) return
      const offset = timeToMinutes(row.startTime) - start
      minutes.fill(value, Math.max(0, offset), Math.max(0, offset + row.durationMinutes))
    }
    for (const a of appointments) if (activeVisit(a)) mark(a, 1)
    for (const b of blocks) mark(b, 2)
    for (const m of minutes) {
      if (m !== 2) available++
      if (m === 1) occupied++
    }
  }
  return available ? Math.round((1000 * occupied) / available) / 10 : 0
}

export const arches = [
  [1, 2],
  [4, 3],
].map((pair) =>
  pair.map((q) => Array.from({ length: 8 }, (_, i) => q * 10 + ([1, 4].includes(q) ? 8 - i : i + 1))),
)
export const fdi = arches.flat(2)
const anatomy = [
  'Incisivo Central',
  'Incisivo Lateral',
  'Canino',
  '1º Pré-molar',
  '2º Pré-molar',
  '1º Molar',
  '2º Molar',
  '3º Molar',
]
export const FDI_TOOTH_NAMES: Record<number, string> = Object.fromEntries(
  fdi.map((n) => [
    n,
    [
      anatomy[(n % 10) - 1],
      n < 30 ? 'Superior' : 'Inferior',
      n < 20 || n >= 40 ? 'Direito' : 'Esquerdo',
    ].join(' '),
  ]),
)
export function totals(p: Pick<TreatmentPlanV2, 'items' | 'discount' | 'installmentsCount'>) {
  const subtotal = p.items.reduce((s, i) => s + Math.round(i.price * 100), 0)
  const net = Math.max(0, subtotal - Math.round(p.discount * 100))
  const count = p.installmentsCount
  const each = Math.floor(net / count)
  return { subtotal: subtotal / 100, net: net / 100, each: each / 100, first: (each + (net % count)) / 100 }
}
export function printSheet(mode: 'agenda' | 'document' | 'payout') {
  document.body.dataset.printMode = mode
  function clear() {
    delete document.body.dataset.printMode
    window.removeEventListener('afterprint', clear)
  }
  window.addEventListener('afterprint', clear)
  window.print()
  window.setTimeout(clear, 60000)
}

export function transactionDay(t: FinancialTransactionV2) {
  return t.status === 'pago' && t.paidAt
    ? t.paidAt.length === 10
      ? t.paidAt
      : localDateISO(new Date(t.paidAt))
    : t.dueDate
}
export function pipeline(plans: TreatmentPlanV2[]) {
  const drafts = plans.filter((p) => p.status === 'rascunho')
  return {
    open: drafts.reduce((sum, p) => sum + totals(p).net, 0),
    conversion: plans.length ? Math.round(1000 * (1 - drafts.length / plans.length)) / 10 : 0,
  }
}
