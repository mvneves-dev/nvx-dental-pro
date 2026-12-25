import type { DentalStateV2 } from '../types/dentalFoundation'
import { timeToMinutes } from './dentalEngine'
import { isCalendarDate } from './format'
const object = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const string = (v: unknown) => typeof v === 'string'
const date = (v: unknown) => typeof v === 'string' && isCalendarDate(v)
const time = (v: unknown) => typeof v === 'string' && Number.isFinite(timeToMinutes(v))
const stamp = (v: unknown) => typeof v === 'string' && Number.isFinite(Date.parse(v))
const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const bool = (v: unknown) => typeof v === 'boolean'
const one =
  (...values: unknown[]) =>
  (v: unknown) =>
    values.includes(v)
const optional = (test: (v: unknown) => boolean) => (v: unknown) => v === undefined || test(v)
const fields = (schema: Record<string, (v: unknown) => boolean>) => (v: unknown) =>
  object(v) && Object.entries(schema).every(([k, test]) => test(v[k]))
const rows = (test: (v: unknown) => boolean) => (v: unknown) => Array.isArray(v) && v.every(test)
const active = { active: bool },
  code = { code: string },
  patient = { patientId: string },
  dentist = { dentistId: string },
  slot = {
    ...dentist,
    date,
    startTime: time,
    durationMinutes: (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v > 0,
  }
const step = one(15, 30),
  notes = optional(string)
const condition = one(
  'saudavel',
  'carie',
  'restauracao',
  'canal',
  'coroa',
  'implante',
  'extracao_indicada',
  'ausente',
)
const collections = {
  dentists: fields({
    ...active,
    name: string,
    cro: string,
    specialty: string,
    chairName: string,
    phone: string,
    email: string,
    color: string,
    commissionPercent: (v) => typeof v === 'number' && v >= 0 && v <= 100,
    workStart: time,
    workEnd: time,
    slotDurationMinutes: step,
  }),
  catalog: fields({
    ...active,
    ...code,
    name: string,
    category: one(
      'Prevenção',
      'Dentística',
      'Endodontia',
      'Ortodontia',
      'Implantodontia',
      'Prótese',
      'Cirurgia',
      'Estética',
    ),
    defaultDurationMinutes: (v) => typeof v === 'number' && Number.isInteger(v) && v >= 15 && v <= 240,
    defaultPrice: number,
    defaultLabCost: number,
  }),
  patients: fields({
    ...active,
    ...code,
    name: string,
    cpf: string,
    birthDate: string,
    phone: string,
    email: string,
    insuranceName: notes,
    preferredDentistId: notes,
    anamnesisNotes: string,
    createdAt: stamp,
    lastVisitDate: optional(date),
    nextRecallDate: optional(date),
    anamnesisAlerts: rows(
      fields({ id: string, label: string, severity: one('critico', 'atencao'), details: notes }),
    ),
  }),
  appointments: fields({
    ...slot,
    ...code,
    ...patient,
    chairName: string,
    procedureSummary: string,
    type: one('avaliacao', 'procedimento', 'retorno', 'urgencia', 'ortodontia'),
    status: one(
      'agendado',
      'confirmado',
      'sala_espera',
      'em_atendimento',
      'finalizado',
      'faltou',
      'desmarcou',
    ),
    arrivedAt: optional(stamp),
    startedAt: optional(stamp),
    finishedAt: optional(stamp),
    whatsappConfirmed: optional(bool),
    notes,
  }),
  blocks: fields({ ...slot, reason: string, category: one('almoco', 'reuniao', 'manutencao', 'folga') }),
  waitlist: fields({
    ...patient,
    dentistId: notes,
    procedureSummary: string,
    createdAt: stamp,
    preferredPeriod: one('manha', 'tarde', 'qualquer'),
    priority: one('normal', 'urgente'),
    notes,
  }),
  clinicalNotes: fields({
    ...patient,
    ...dentist,
    date,
    title: string,
    description: string,
    toothNumbers: optional(rows(number)),
  }),
  treatmentPlans: fields({
    ...code,
    ...patient,
    title: string,
    createdAt: stamp,
    discount: number,
    installmentsCount: (v) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 12,
    status: one('rascunho', 'aprovado', 'em_andamento', 'concluido'),
    notes,
    items: rows(
      fields({
        id: string,
        ...dentist,
        procedureId: string,
        procedureName: string,
        price: number,
        labCost: number,
        status: one('orcado', 'aprovado', 'em_execucao', 'concluido', 'cancelado'),
        toothNumber: optional(number),
        faces: optional(rows(one('O', 'V', 'L', 'M', 'D'))),
        completedAt: optional(stamp),
      }),
    ),
  }),
  transactions: fields({
    ...code,
    kind: one('receita', 'despesa'),
    description: string,
    category: string,
    dueDate: date,
    amount: number,
    status: one('pendente', 'pago', 'atrasado'),
    paidAt: optional(stamp),
    patientId: notes,
    dentistId: notes,
    treatmentPlanId: notes,
    paymentMethod: optional(one('pix', 'cartao_credito', 'cartao_debito', 'boleto', 'dinheiro')),
  }),
  labOrders: fields({
    ...code,
    ...patient,
    ...dentist,
    labName: string,
    workType: string,
    toothNumbers: string,
    sentAt: stamp,
    expectedReturnDate: date,
    cost: number,
    status: one('enviado', 'em_prova', 'ajustes', 'recebido', 'instalado'),
  }),
}
export function validateDentalState(v: unknown, issues: string[] = []): v is DentalStateV2 {
  if (
    !object(v) ||
    !one('clinic_admin', 'dentist', 'reception')(v.activeRole) ||
    !fields({
      name: string,
      cnpj: string,
      croClinic: string,
      phone: string,
      email: string,
      address: string,
      defaultSlotMinutes: step,
      recallMonthsDefault: (v) => typeof v === 'number' && Number.isInteger(v) && v > 0,
    })(v.clinic) ||
    !object(v.odontograms)
  )
    return false
  if (
    !Object.values(v.odontograms).every(
      rows(
        fields({
          toothNumber: number,
          wholeTooth: optional(condition),
          faces: (f) => object(f) && Object.values(f).every(condition),
          notes,
          updatedAt: stamp,
        }),
      ),
    )
  )
    return false
  const labels: Record<string, string> = {
    dentists: 'dentistas',
    patients: 'pacientes',
    catalog: 'catálogo',
    clinicalNotes: 'evoluções',
    appointments: 'consultas',
    treatmentPlans: 'planos',
    labOrders: 'próteses',
    transactions: 'lançamentos',
    blocks: 'bloqueios',
    waitlist: 'fila de encaixe',
  }
  const ids = new Map<string, Set<string>>()
  for (const [key, test] of Object.entries(collections)) {
    const list = v[key],
      seen = new Set<string>()
    if (!Array.isArray(list)) {
      issues.push('Coleção ausente ou inválida: ' + labels[key] + '.')
      return false
    }
    for (const row of list) {
      if (!object(row) || typeof row.id !== 'string' || !row.id || seen.has(row.id) || !test(row)) {
        issues.push('Registro inválido ou duplicado em ' + labels[key] + ' na linha ' + (seen.size + 1) + '.')
        return false
      }
      seen.add(row.id)
    }
    ids.set(key, seen)
  }
  if (
    !Array.isArray(v.dentists) ||
    v.dentists.some((d) => d.workStart >= d.workEnd) ||
    !v.dentists.some((d) => d.id === v.activeDentistId && d.active && d.workEnd > d.workStart)
  ) {
    issues.push('Verifique o dentista ativo e os horários de expediente.')
    return false
  }
  for (const key of Object.keys(collections)) {
    const list = v[key]
    if (
      !Array.isArray(list) ||
      list.some(
        (r) =>
          (r.dentistId !== undefined && !ids.get('dentists')?.has(r.dentistId)) ||
          (r.patientId !== undefined && !ids.get('patients')?.has(r.patientId)),
      )
    ) {
      issues.push('Paciente ou dentista inexistente em ' + labels[key] + '.')
      return false
    }
  }
  if (
    !Array.isArray(v.treatmentPlans) ||
    v.treatmentPlans.some(
      (p) =>
        !Array.isArray(p.items) ||
        p.items.some(
          (item: unknown) =>
            !object(item) ||
            typeof item.dentistId !== 'string' ||
            typeof item.procedureId !== 'string' ||
            !ids.get('dentists')?.has(item.dentistId) ||
            !ids.get('catalog')?.has(item.procedureId),
        ),
    )
  ) {
    issues.push('Há planos com dentista ou procedimento inexistente.')
    return false
  }
  if (
    !Array.isArray(v.patients) ||
    v.patients.some((p) => p.preferredDentistId && !ids.get('dentists')?.has(p.preferredDentistId)) ||
    !Array.isArray(v.transactions) ||
    v.transactions.some((t) => t.treatmentPlanId && !ids.get('treatmentPlans')?.has(t.treatmentPlanId)) ||
    Object.keys(v.odontograms).some((k) => !ids.get('patients')?.has(k))
  ) {
    issues.push('Verifique os vínculos de pacientes, planos e dentistas.')
    return false
  }
  return true
}
