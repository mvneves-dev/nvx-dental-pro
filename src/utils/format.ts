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

export function calculateAge(birthDate: string, today = new Date()): number {
  if (!isCalendarDate(birthDate)) return 0
  const age = today.getFullYear() - Number(birthDate.slice(0, 4))
  const birthdayPending = localDateISO(today).slice(5) < birthDate.slice(5)
  return Math.max(0, age - Number(birthdayPending))
}

export function addCalendarMonths(date: Date, months: number): string {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1, 12)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0, 12).getDate()
  target.setDate(Math.min(date.getDate(), lastDay))
  return localDateISO(target)
}
