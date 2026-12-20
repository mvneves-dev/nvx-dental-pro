import { ACCESS_ROLES, CHAIRS, LEAD_SOURCES, TOOTH_CONDITIONS, TOOTH_FACES } from '../types/dental'
import type {
  Anamnesis, Appointment, ClinicalDocument, ClinicalNote, DentalState, Dentist,
  CrmLead, FinancialTransaction, HofRecord, InventoryItem, InventoryMovement, OrthodonticCare,
  Patient, PatientAttachment, ProcedureCatalogItem, ScheduleBlock, ToothRecord, TreatmentItem,
  TreatmentPlan, WaitlistEntry,
} from '../types/dental'
import { isCalendarDate, timeToMinutes, toCents } from '../utils/format'
import { isPermanentTooth } from '../utils/odontogram'

type Check<T> = (value: unknown) => value is T

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function shape<T extends object>(checks: { [K in keyof T]-?: Check<T[K]> }): Check<T> {
  const keys = Object.keys(checks) as (keyof T & string)[]
  return (value): value is T => isRecord(value) && keys.every((key) => checks[key](value[key]))
}

function optional<T>(check: Check<T>): Check<T | undefined> {
  return (value): value is T | undefined => value === undefined || check(value)
}

function list<T>(check: Check<T>): Check<T[]> {
  return (value): value is T[] => Array.isArray(value) && value.every((entry: unknown) => check(entry))
}

function entities<T extends { id: string }>(check: Check<T>): Check<T[]> {
  const isList = list(check)
  return (value): value is T[] => isList(value) && new Set(value.map(({ id }) => id)).size === value.length
}

function oneOf<const T extends string>(...values: T[]): Check<T> {
  const allowed: ReadonlySet<unknown> = new Set(values)
  return (value): value is T => allowed.has(value)
}

const string: Check<string> = (value): value is string => typeof value === 'string'
const required: Check<string> = (value): value is string => string(value) && value.trim().length > 0
const boolean: Check<boolean> = (value): value is boolean => typeof value === 'boolean'
const positiveInteger: Check<number> = (value): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0
const money: Check<number> = (value): value is number =>
  typeof value === 'number' && value >= 0 && Number.isSafeInteger(toCents(value))
const percent: Check<number> = (value): value is number =>
  typeof value === 'number' && value >= 0 && value <= 100
const date: Check<string> = (value): value is string => string(value) && isCalendarDate(value)
const dateISO: Check<string> = (value): value is string =>
  string(value) && isCalendarDate(value.slice(0, 10)) &&
  (value.length === 10 || (value[10] === 'T' && Number.isFinite(Date.parse(value))))
const time: Check<string> = (value): value is string =>
  string(value) && Number.isFinite(timeToMinutes(value))
const tooth: Check<number> = (value): value is number => typeof value === 'number' && isPermanentTooth(value)
const face = oneOf(...TOOTH_FACES)
const condition = oneOf(...TOOTH_CONDITIONS)

export const isClinic = shape<DentalState['clinic']>({
  name: required, cnpj: string, address: string, phone: string, email: string, monthlySalesGoal: money,
})

export const isDentist = shape<Dentist>({
  id: required, name: required, cro: required, specialty: string, color: string, phone: string, email: string,
  commissionPercent: percent,
})

export const isAccessRole = oneOf(...ACCESS_ROLES)
export const isChair = oneOf(...CHAIRS)
export const isImageDataUrl: Check<string> = (value): value is string =>
  string(value) && /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/]+={0,2}$/i.test(value)

const ortho = shape<OrthodonticCare>({
  active: boolean, type: oneOf('fixo', 'alinhador'), currentAligner: optional(positiveInteger),
  totalAligners: optional(positiveInteger), lastMaintenance: optional(date),
  nextMaintenance: optional(date), notes: optional(string),
})

const isOrtho: Check<OrthodonticCare> = (value): value is OrthodonticCare =>
  ortho(value) &&
  (value.currentAligner === undefined || value.totalAligners === undefined || value.currentAligner <= value.totalAligners) &&
  (value.lastMaintenance === undefined || value.nextMaintenance === undefined || value.nextMaintenance >= value.lastMaintenance)

export const isHofRecord = shape<HofRecord>({
  id: required, zone: required, x: percent, y: percent, product: required, units: required,
  dateISO, dentistId: required, notes: optional(string),
})

export const isAttachment = shape<PatientAttachment>({
  id: required, title: required, category: oneOf('radiografia', 'foto_intraoral', 'antes', 'depois', 'exame'),
  dateISO, dataUrl: isImageDataUrl,
})

const toothRecord = shape<ToothRecord>({
  number: tooth, wholeCondition: optional(condition), notes: optional(string),
  faces: (value): value is ToothRecord['faces'] =>
    isRecord(value) && Object.entries(value).every(([key, marking]) => face(key) && condition(marking)),
})

export const isAnamnesis = shape<Anamnesis>({
  allergies: string, medications: string, chronicConditions: string, bleedingIssues: boolean,
  pregnant: boolean, smoker: boolean, bloodPressure: string, observations: string, updatedAt: dateISO,
})

export const isClinicalNote = shape<ClinicalNote>({
  id: required, dateISO, dentistId: required, title: required, description: required, teeth: optional(list(tooth)),
})

export const isPatient = shape<Patient>({
  id: required, name: required, cpf: required, birthDate: date, phone: string, email: string,
  address: string, insurance: optional(string), status: oneOf('ativo', 'em_tratamento', 'inativo'),
  createdAt: dateISO, anamnesis: isAnamnesis, clinicalNotes: entities(isClinicalNote),
  hofRecords: entities(isHofRecord), attachments: entities(isAttachment),
  referredByPatientId: optional(required), leadSource: optional(oneOf(...LEAD_SOURCES)),
  returnDueDate: optional(date), ortho: optional(isOrtho),
  odontogram: (value): value is Patient['odontogram'] =>
    isRecord(value) && Object.entries(value).every(
      ([key, record]) => toothRecord(record) && key === String(record.number),
    ),
})

export const isProcedure = shape<ProcedureCatalogItem>({
  id: required, code: required, name: required, defaultPrice: money, durationMinutes: positiveInteger,
  category: oneOf('Preventivo', 'Restaurador', 'Endodontia', 'Cirurgia', 'Ortodontia', 'Prótese', 'Estética'),
})

export const isTreatmentItemStatus = oneOf('planejado', 'em_andamento', 'concluido')

const treatmentItem = shape<TreatmentItem>({
  id: required, procedureId: required, procedureName: required, toothNumber: optional(tooth),
  faces: optional(list(face)), dentistId: required, price: money, status: isTreatmentItemStatus,
})

const treatmentPlan = shape<TreatmentPlan>({
  id: required, patientId: required, title: required, createdAt: dateISO, discountPercent: percent,
  status: oneOf('orcamento', 'aprovado', 'em_andamento', 'concluido', 'cancelado'),
  installments: positiveInteger, items: entities(treatmentItem), notes: optional(string),
})

export const isTreatmentPlan: Check<TreatmentPlan> = (value): value is TreatmentPlan =>
  treatmentPlan(value) &&
  Number.isSafeInteger(value.items.reduce((total, item) => total + toCents(item.price), 0))

const appointment = shape<Appointment>({
  id: required, patientId: required, dentistId: required, date, startTime: time, durationMinutes: positiveInteger,
  chair: isChair,
  type: oneOf('avaliacao', 'procedimento', 'retorno', 'urgencia'),
  status: oneOf('agendado', 'confirmado', 'em_atendimento', 'concluido', 'faltou', 'cancelado'),
  notes: optional(string),
})

export const isAppointment: Check<Appointment> = (value): value is Appointment =>
  appointment(value) && timeToMinutes(value.startTime) + value.durationMinutes <= 24 * 60

export const isPaymentMethod = oneOf('pix', 'credito', 'debito', 'dinheiro', 'boleto')

const transaction = shape<FinancialTransaction>({
  id: required, type: oneOf('receita', 'despesa'), category: required, description: required,
  amount: money, dueDate: date, paidAt: optional(dateISO), status: oneOf('pendente', 'pago', 'atrasado'),
  paymentMethod: isPaymentMethod, patientId: optional(required), treatmentPlanId: optional(required),
})

export const isTransaction: Check<FinancialTransaction> = (value): value is FinancialTransaction =>
  transaction(value) && (value.status === 'pago' ? value.paidAt !== undefined : value.paidAt === undefined)

const document = shape<ClinicalDocument>({
  id: required, patientId: required, dentistId: required,
  type: oneOf('receita', 'atestado', 'encaminhamento', 'contrato', 'termo_consentimento'),
  createdAt: dateISO, content: required, daysOff: optional(positiveInteger), cid: optional(string),
  signatureDataUrl: optional((value): value is string | null => value === null || isImageDataUrl(value)),
  signedAt: optional(dateISO),
})

export const isClinicalDocument: Check<ClinicalDocument> = (value): value is ClinicalDocument =>
  document(value) && Boolean(value.signatureDataUrl) === Boolean(value.signedAt)

const scheduleBlock = shape<ScheduleBlock>({
  id: required, dentistId: optional(required), chair: optional(isChair), date,
  startTime: time, endTime: time, reason: required,
})

export const isScheduleBlock: Check<ScheduleBlock> = (value): value is ScheduleBlock =>
  scheduleBlock(value) && value.startTime < value.endTime

export const isWaitlistEntry = shape<WaitlistEntry>({
  id: required, patientId: required, dentistId: optional(required), preferredPeriod: oneOf('manha', 'tarde', 'qualquer'),
  notes: string, createdAt: dateISO,
})

export const isCrmLead = shape<CrmLead>({
  id: required, patientId: optional(required), name: required, phone: required, interest: required,
  estimatedValue: money, stage: oneOf('novo_lead', 'avaliacao_agendada', 'orcamento_enviado', 'negociacao', 'aprovado', 'perdido'),
  dentistId: optional(required), source: required, createdAt: dateISO, lastContactAt: dateISO, notes: optional(string),
})

const quantity: Check<number> = (value): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER

export const isInventoryItem = shape<InventoryItem>({
  id: required, sku: required, name: required,
  category: oneOf('Descartáveis', 'Anestésicos', 'Resinas', 'Endodontia', 'Ortodontia', 'Esterilização'),
  unit: required, quantity, minQuantity: quantity, unitCost: money,
  batch: optional(string), expiresAt: optional(date), supplier: optional(string),
})

export const isInventoryMovement = shape<InventoryMovement>({
  id: required, itemId: required, type: oneOf('entrada', 'saida'), dateISO, reason: required,
  quantity: (value): value is number => quantity(value) && value > 0,
})

const dentalState = shape<DentalState>({
  clinic: isClinic, dentists: entities(isDentist), patients: entities(isPatient), procedures: entities(isProcedure),
  treatmentPlans: entities(isTreatmentPlan), appointments: entities(isAppointment),
  transactions: entities(isTransaction), documents: entities(isClinicalDocument),
  scheduleBlocks: entities(isScheduleBlock), waitlist: entities(isWaitlistEntry),
  crmLeads: entities(isCrmLead), inventory: entities(isInventoryItem), inventoryMovements: entities(isInventoryMovement),
  activeRole: isAccessRole, activeDentistId: optional(required),
})

function withDefaults(value: unknown): unknown {
  if (!isRecord(value)) return value
  const legacyDentists: unknown[] = Array.isArray(value.dentists) ? value.dentists : []
  return {
    scheduleBlocks: [], waitlist: [], crmLeads: [], inventory: [], inventoryMovements: [],
    activeRole: 'admin',
    ...value,
    clinic: isRecord(value.clinic) ? { monthlySalesGoal: 0, ...value.clinic } : value.clinic,
    dentists: Array.isArray(value.dentists)
      ? legacyDentists.map((entry) => isRecord(entry) ? { commissionPercent: 0, ...entry } : entry)
      : value.dentists,
    patients: Array.isArray(value.patients)
      ? value.patients.map((entry: unknown) => isRecord(entry) ? { hofRecords: [], attachments: [], ...entry } : entry)
      : value.patients,
    appointments: Array.isArray(value.appointments)
      ? value.appointments.map((entry: unknown) => {
        if (!isRecord(entry)) return entry
        const index = legacyDentists.findIndex((dentist) => isRecord(dentist) && dentist.id === entry.dentistId)
        return { chair: CHAIRS[Math.max(0, index) % CHAIRS.length], ...entry }
      })
      : value.appointments,
  }
}

export function parseDentalState(json: string): DentalState | undefined {
  try {
    const value = withDefaults(JSON.parse(json))
    return dentalState(value) ? value : undefined
  } catch {
    return undefined
  }
}
