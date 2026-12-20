import { FDI_PERMANENT_TEETH } from '../types/dental'
import type { ToothRecord } from '../types/dental'

const permanentTeeth: ReadonlySet<number> = new Set(FDI_PERMANENT_TEETH)

export function isPermanentTooth(number: number): boolean {
  return permanentTeeth.has(number)
}

export function createOdontogram(markings: ToothRecord[] = []): Record<number, ToothRecord> {
  const byNumber = new Map(markings.map((record) => [record.number, record]))
  const odontogram: Record<number, ToothRecord> = {}

  for (const number of FDI_PERMANENT_TEETH) {
    const record = byNumber.get(number)
    odontogram[number] = record ? { ...record, faces: { ...record.faces } } : { number, faces: {} }
  }

  return odontogram
}
