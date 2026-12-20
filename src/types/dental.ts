export interface Dentist {
  id: string
  name: string
  cro: string
  specialty: string
  color: string
  phone: string
  email: string
  commissionPercent: number
}

export const TOOTH_FACES = ['vestibular', 'lingual', 'mesial', 'distal', 'oclusal'] as const
export type ToothFace = (typeof TOOTH_FACES)[number]

export const TOOTH_CONDITIONS = [
  'saudavel', 'carie', 'restauracao', 'canal', 'extracao', 'implante', 'coroa', 'ausente',
] as const
export type ToothCondition = (typeof TOOTH_CONDITIONS)[number]

export const FDI_PERMANENT_TEETH = [
  11, 12, 13, 14, 15, 16, 17, 18,
  21, 22, 23, 24, 25, 26, 27, 28,
  31, 32, 33, 34, 35, 36, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48,
] as const

export interface ToothRecord {
  number: number
  wholeCondition?: ToothCondition
  faces: Partial<Record<ToothFace, ToothCondition>>
  notes?: string
}

export interface Anamnesis {
  allergies: string
  medications: string
  chronicConditions: string
  bleedingIssues: boolean
  pregnant: boolean
  smoker: boolean
  bloodPressure: string
  observations: string
  updatedAt: string
}

export interface ClinicalNote {
  id: string
  dateISO: string
  dentistId: string
  title: string
  description: string
  teeth?: number[]
}

export interface Patient {
  id: string
  name: string
  cpf: string
  birthDate: string
  phone: string
  email: string
  address: string
  insurance?: string
  status: 'ativo' | 'em_tratamento' | 'inativo'
  createdAt: string
  anamnesis: Anamnesis
  odontogram: Record<number, ToothRecord>
  clinicalNotes: ClinicalNote[]
  referredByPatientId?: string
  leadSource?: LeadSource
  returnDueDate?: string
  ortho?: OrthodonticCare
  hofRecords: HofRecord[]
  attachments: PatientAttachment[]
}

export const LEAD_SOURCES = ['Instagram', 'Google', 'Indicação', 'WhatsApp', 'Passante'] as const
export type LeadSource = (typeof LEAD_SOURCES)[number]

export interface OrthodonticCare {
  active: boolean
  type: 'fixo' | 'alinhador'
  currentAligner?: number
  totalAligners?: number
  lastMaintenance?: string
  nextMaintenance?: string
  notes?: string
}

export interface HofRecord {
  id: string
  zone: string
  x: number
  y: number
  product: string
  units: string
  dateISO: string
  dentistId: string
  notes?: string
}

export interface PatientAttachment {
  id: string
  title: string
  category: 'radiografia' | 'foto_intraoral' | 'antes' | 'depois' | 'exame'
  dateISO: string
  dataUrl: string
}

export type ProcedureCategory =
  | 'Preventivo' | 'Restaurador' | 'Endodontia' | 'Cirurgia' | 'Ortodontia' | 'Prótese' | 'Estética'

export interface ProcedureCatalogItem {
  id: string
  code: string
  name: string
  category: ProcedureCategory
  defaultPrice: number
  durationMinutes: number
}

export interface TreatmentItem {
  id: string
  procedureId: string
  procedureName: string
  toothNumber?: number
  faces?: ToothFace[]
  dentistId: string
  price: number
  status: 'planejado' | 'em_andamento' | 'concluido'
}

export interface TreatmentPlan {
  id: string
  patientId: string
  title: string
  createdAt: string
  status: 'orcamento' | 'aprovado' | 'em_andamento' | 'concluido' | 'cancelado'
  discountPercent: number
  installments: number
  items: TreatmentItem[]
  notes?: string
}

export interface Appointment {
  id: string
  patientId: string
  dentistId: string
  chair: Chair
  date: string
  startTime: string
  durationMinutes: number
  type: 'avaliacao' | 'procedimento' | 'retorno' | 'urgencia'
  status: 'agendado' | 'confirmado' | 'em_atendimento' | 'concluido' | 'faltou' | 'cancelado'
  notes?: string
}

export const CHAIRS = ['Cadeira 1', 'Cadeira 2', 'Cadeira 3'] as const
export type Chair = (typeof CHAIRS)[number]

export interface ScheduleBlock {
  id: string
  dentistId?: string
  chair?: Chair
  date: string
  startTime: string
  endTime: string
  reason: string
}

export interface WaitlistEntry {
  id: string
  patientId: string
  dentistId?: string
  preferredPeriod: 'manha' | 'tarde' | 'qualquer'
  notes: string
  createdAt: string
}

export interface FinancialTransaction {
  id: string
  type: 'receita' | 'despesa'
  category: string
  description: string
  amount: number
  dueDate: string
  paidAt?: string
  status: 'pendente' | 'pago' | 'atrasado'
  paymentMethod: 'pix' | 'credito' | 'debito' | 'dinheiro' | 'boleto'
  patientId?: string
  treatmentPlanId?: string
}

export interface ClinicalDocument {
  id: string
  patientId: string
  dentistId: string
  type: 'receita' | 'atestado' | 'encaminhamento' | 'contrato' | 'termo_consentimento'
  createdAt: string
  content: string
  daysOff?: number
  cid?: string
  signatureDataUrl?: string | null
  signedAt?: string
}

export interface CrmLead {
  id: string
  patientId?: string
  name: string
  phone: string
  interest: string
  estimatedValue: number
  stage: 'novo_lead' | 'avaliacao_agendada' | 'orcamento_enviado' | 'negociacao' | 'aprovado' | 'perdido'
  dentistId?: string
  source: string
  createdAt: string
  lastContactAt: string
  notes?: string
}

export interface InventoryItem {
  id: string
  sku: string
  name: string
  category: 'Descartáveis' | 'Anestésicos' | 'Resinas' | 'Endodontia' | 'Ortodontia' | 'Esterilização'
  unit: string
  quantity: number
  minQuantity: number
  unitCost: number
  batch?: string
  expiresAt?: string
  supplier?: string
}

export interface InventoryMovement {
  id: string
  itemId: string
  type: 'entrada' | 'saida'
  quantity: number
  dateISO: string
  reason: string
}

export const ACCESS_ROLES = ['admin', 'dentist', 'reception'] as const
export type AccessRole = (typeof ACCESS_ROLES)[number]

export interface DentalState {
  clinic: { name: string; cnpj: string; address: string; phone: string; email: string; monthlySalesGoal: number }
  dentists: Dentist[]
  patients: Patient[]
  procedures: ProcedureCatalogItem[]
  treatmentPlans: TreatmentPlan[]
  appointments: Appointment[]
  transactions: FinancialTransaction[]
  documents: ClinicalDocument[]
  scheduleBlocks: ScheduleBlock[]
  waitlist: WaitlistEntry[]
  crmLeads: CrmLead[]
  inventory: InventoryItem[]
  inventoryMovements: InventoryMovement[]
  activeRole: AccessRole
  activeDentistId?: string
}
