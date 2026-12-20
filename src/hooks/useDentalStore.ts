import { useSyncExternalStore } from 'react'
import { createSeedData, seedData } from '../data/seedData'
import {
  isAccessRole, isAnamnesis, isAppointment, isAttachment, isClinic, isClinicalDocument, isClinicalNote,
  isCrmLead, isDentist, isHofRecord, isInventoryItem, isInventoryMovement, isPatient, isPaymentMethod,
  isProcedure, isScheduleBlock, isTransaction, isTreatmentItemStatus, isTreatmentPlan,
  isWaitlistEntry, parseDentalState,
} from '../data/validation'
import { CHAIRS, TOOTH_CONDITIONS, TOOTH_FACES } from '../types/dental'
import type {
  AccessRole, Anamnesis, Appointment, ClinicalDocument, ClinicalNote, CrmLead, DentalState, Dentist,
  FinancialTransaction, HofRecord, InventoryItem, InventoryMovement, OrthodonticCare, Patient,
  PatientAttachment, ProcedureCatalogItem, ScheduleBlock, ToothCondition, ToothFace, ToothRecord,
  TreatmentItem, TreatmentPlan, WaitlistEntry,
} from '../types/dental'
import {
  addCalendarMonths, calculatePlanTotals, generateId, hasAppointmentConflict,
  isCalendarDate, localDateISO, toCents,
} from '../utils/format'
import { createOdontogram, isPermanentTooth } from '../utils/odontogram'
import { overlapsBlock, sessionDentist } from '../utils/clinic'
import { commissionReport } from '../utils/finance'

const STORAGE_KEY = 'nvx-dental-pro-v1'
const subscribers = new Set<() => void>()
let currentState: DentalState | undefined

export type StoreResult<T> = { ok: true; data: T } | { ok: false; error: string }

type PatientRegistration = Omit<Patient, 'id' | 'createdAt' | 'anamnesis' | 'odontogram' | 'clinicalNotes' | 'hofRecords' | 'attachments' | 'ortho' | 'returnDueDate' | 'referredByPatientId'>
type PatientInput = Omit<PatientRegistration, 'status'> & Pick<Patient, 'ortho' | 'returnDueDate' | 'referredByPatientId'> & {
  status?: Patient['status']
  anamnesis?: Partial<Omit<Anamnesis, 'updatedAt'>>
}
type RegistrationChanges = Partial<Omit<PatientRegistration, 'insurance' | 'leadSource'>> & {
  insurance?: string | null
  leadSource?: Patient['leadSource'] | null
  referredByPatientId?: string | null
  returnDueDate?: string | null
}
type AppointmentInput = Omit<Appointment, 'id' | 'status' | 'chair'> & Partial<Pick<Appointment, 'status' | 'chair'>>
type TreatmentItemInput = Omit<TreatmentItem, 'id' | 'status'> & Partial<Pick<TreatmentItem, 'id' | 'status'>>
type TreatmentPlanInput = Omit<TreatmentPlan, 'id' | 'createdAt' | 'status' | 'items'> & {
  items: TreatmentItemInput[]
}
type TransactionInput = Omit<FinancialTransaction, 'id' | 'status' | 'paidAt'> &
  Partial<Pick<FinancialTransaction, 'status' | 'paidAt'>>

function failure(error: string): StoreResult<never> {
  return { ok: false, error }
}

const denied = () => failure('Seu perfil não tem permissão para esta ação.')

function completeOdontograms(state: DentalState): DentalState {
  return {
    ...state,
    patients: state.patients.map((patient) => ({
      ...patient,
      odontogram: createOdontogram(Object.values(patient.odontogram)),
    })),
  }
}

export function getDentalState(): DentalState {
  if (currentState) return currentState
  currentState = seedData
  if (typeof window === 'undefined') return currentState

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved !== null) {
      const parsed = parseDentalState(saved)
      if (parsed) {
        currentState = completeOdontograms(parsed)
        const migrated = JSON.stringify(currentState)
        if (migrated !== saved) window.localStorage.setItem(STORAGE_KEY, migrated)
      }
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState))
    }
  } catch {
    // Mantém a leitura funcional quando o navegador bloqueia o armazenamento.
  }
  return currentState
}

function notify(): void {
  for (const listener of subscribers) listener()
}

function onStorageChange(event: StorageEvent): void {
  if (event.storageArea !== window.localStorage || (event.key !== STORAGE_KEY && event.key !== null)) return
  const updated = event.newValue === null ? createSeedData() : parseDentalState(event.newValue)
  if (!updated) return
  currentState = completeOdontograms(updated)
  notify()
}

function subscribe(listener: () => void): () => void {
  if (subscribers.size === 0 && typeof window !== 'undefined') {
    window.addEventListener('storage', onStorageChange)
  }
  subscribers.add(listener)
  return () => {
    subscribers.delete(listener)
    if (subscribers.size === 0 && typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorageChange)
    }
  }
}

function commit<T>(next: DentalState, data: T): StoreResult<T> {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      return failure('Não foi possível salvar as alterações no armazenamento do navegador.')
    }
  }
  currentState = next
  notify()
  return { ok: true, data }
}

function upsert<T extends { id: string }>(collection: T[], entry: T): T[] {
  return collection.some(({ id }) => id === entry.id)
    ? collection.map((existing) => existing.id === entry.id ? entry : existing)
    : [...collection, entry]
}

function remove(
  key: 'appointments' | 'transactions' | 'documents' | 'scheduleBlocks' | 'waitlist' | 'crmLeads' | 'inventory' | 'dentists' | 'procedures',
  id: string,
): StoreResult<undefined> {
  const state = getDentalState()
  if (['transactions', 'dentists', 'procedures'].includes(key) && state.activeRole !== 'admin') return denied()
  if (['documents', 'crmLeads', 'inventory'].includes(key) &&
      (key === 'documents' ? state.activeRole === 'reception' : state.activeRole === 'dentist')) return denied()
  if (!state[key].some((entry) => entry.id === id)) return failure('Registro não encontrado.')
  return commit({ ...state, [key]: state[key].filter((entry) => entry.id !== id) }, undefined)
}

function hasPatient(state: DentalState, id: string): boolean {
  return state.patients.some((patient) => patient.id === id)
}

function hasDentist(state: DentalState, id: string): boolean {
  return state.dentists.some((dentist) => dentist.id === id)
}

function savePatient(state: DentalState, patient: Patient, lead?: CrmLead): StoreResult<Patient> {
  if (patient.referredByPatientId !== undefined) {
    const visited = new Set([patient.id])
    let referrer: string | undefined = patient.referredByPatientId
    while (referrer !== undefined) {
      const person = state.patients.find(({ id }) => id === referrer)
      if (!person || visited.has(person.id)) return failure('Selecione uma indicação válida de outro paciente.')
      visited.add(person.id)
      referrer = person.referredByPatientId
    }
  }
  return commit({
    ...state, patients: upsert(state.patients, patient),
    crmLeads: lead ? upsert(state.crmLeads, { ...lead, patientId: patient.id }) : state.crmLeads,
  }, patient)
}

function changePatient(id: string, update: (patient: Patient) => StoreResult<Patient>): StoreResult<Patient> {
  const patient = getDentalState().patients.find((entry) => entry.id === id)
  return patient ? update(patient) : failure('Paciente não encontrado.')
}

function validateRegistration(patient: Patient): boolean {
  return isPatient(patient) && patient.birthDate <= localDateISO(new Date())
}

function createPatient(input: PatientInput, leadId?: string): StoreResult<Patient> {
  const state = getDentalState()
  const lead = leadId === undefined ? undefined : state.crmLeads.find(({ id }) => id === leadId)
  if (leadId !== undefined && state.activeRole === 'dentist') return denied()
  if (leadId !== undefined && (!lead || lead.patientId)) return failure('A oportunidade não está disponível para conversão.')
  if (lead && state.patients.some(({ cpf }) => cpf.replace(/\D/g, '') === input.cpf.replace(/\D/g, ''))) {
    return failure('Este CPF já está cadastrado. Vincule o paciente existente na oportunidade.')
  }
  const { anamnesis, ...registration } = input
  const now = new Date().toISOString()
  const patient: Patient = {
    ...registration,
    id: generateId('paciente'),
    status: registration.status ?? 'ativo',
    createdAt: now,
    anamnesis: {
      allergies: '', medications: '', chronicConditions: '', bleedingIssues: false,
      pregnant: false, smoker: false, bloodPressure: '', observations: '',
      ...anamnesis,
      updatedAt: now,
    },
    odontogram: createOdontogram(),
    clinicalNotes: [],
    hofRecords: [],
    attachments: [],
  }
  if (state.activeRole === 'reception' && (input.anamnesis !== undefined || input.ortho !== undefined)) return denied()
  if (!validateRegistration(patient)) return failure('Confira o nome, o CPF e a data de nascimento do paciente.')
  return savePatient(state, patient, lead)
}

function updatePatient(
  id: string,
  changes: RegistrationChanges,
): StoreResult<Patient> {
  return changePatient(id, (patient) => {
    const { insurance, leadSource, referredByPatientId, returnDueDate, ...registration } = changes
    const updated = { ...patient, ...registration }
    if (insurance === null) delete updated.insurance
    else if (insurance !== undefined) updated.insurance = insurance
    if (leadSource === null) delete updated.leadSource
    else if (leadSource !== undefined) updated.leadSource = leadSource
    if (referredByPatientId === null) delete updated.referredByPatientId
    else if (referredByPatientId !== undefined) updated.referredByPatientId = referredByPatientId
    if (returnDueDate === null) delete updated.returnDueDate
    else if (returnDueDate !== undefined) updated.returnDueDate = returnDueDate
    if (!validateRegistration(updated)) return failure('Confira os dados cadastrais do paciente.')
    return savePatient(getDentalState(), updated)
  })
}

function updateAnamnesis(id: string, changes: Partial<Omit<Anamnesis, 'updatedAt'>>): StoreResult<Patient> {
  if (getDentalState().activeRole === 'reception') return denied()
  return changePatient(id, (patient) => {
    const anamnesis = { ...patient.anamnesis, ...changes, updatedAt: new Date().toISOString() }
    if (!isAnamnesis(anamnesis)) return failure('Confira os dados da anamnese.')
    return savePatient(getDentalState(), { ...patient, anamnesis })
  })
}

function updateOdontogram(
  patientId: string,
  toothNumber: number,
  condition: ToothCondition | null,
  face?: ToothFace,
): StoreResult<Patient> {
  if (getDentalState().activeRole === 'reception') return denied()
  if (!isPermanentTooth(toothNumber)) return failure('Selecione um dente permanente no padrão FDI.')
  if (condition !== null && !TOOTH_CONDITIONS.includes(condition)) return failure('Condição inválida.')
  if (face !== undefined && !TOOTH_FACES.includes(face)) return failure('Face dentária inválida.')

  return changePatient(patientId, (patient) => {
    const previous = patient.odontogram[toothNumber]
    const tooth: ToothRecord = { ...previous, number: toothNumber, faces: { ...previous?.faces } }
    if (face !== undefined) {
      if (condition === null) delete tooth.faces[face]
      else tooth.faces[face] = condition
    } else if (condition === null) {
      delete tooth.wholeCondition
    } else {
      tooth.wholeCondition = condition
    }
    return savePatient(getDentalState(), {
      ...patient,
      odontogram: { ...patient.odontogram, [toothNumber]: tooth },
    })
  })
}

function updateToothDetails(patientId: string, toothNumber: number, notes: string, clear = false): StoreResult<Patient> {
  const state = getDentalState()
  if (state.activeRole === 'reception') return denied()
  if (!isPermanentTooth(toothNumber)) return failure('Selecione um dente permanente no padrão FDI.')
  return changePatient(patientId, (patient) => {
    const record: ToothRecord = clear ? { number: toothNumber, faces: {} } :
      { ...patient.odontogram[toothNumber], number: toothNumber, faces: patient.odontogram[toothNumber]?.faces ?? {} }
    if (notes.trim() && !clear) record.notes = notes.trim()
    else delete record.notes
    return savePatient(state, { ...patient, odontogram: { ...patient.odontogram, [toothNumber]: record } })
  })
}

function addClinicalNote(
  patientId: string,
  input: Omit<ClinicalNote, 'id' | 'dateISO'> & { dateISO?: string },
): StoreResult<Patient> {
  if (getDentalState().activeRole === 'reception') return denied()
  return changePatient(patientId, (patient) => {
    const state = getDentalState()
    const note: ClinicalNote = {
      ...input, id: generateId('evolucao'), dateISO: input.dateISO ?? new Date().toISOString(),
    }
    if (!isClinicalNote(note) || !hasDentist(state, note.dentistId)) {
      return failure('Confira o profissional, a data e os dados da evolução clínica.')
    }
    return savePatient(state, { ...patient, clinicalNotes: [...patient.clinicalNotes, note] })
  })
}

function removeClinicalNote(patientId: string, noteId: string): StoreResult<Patient> {
  if (getDentalState().activeRole === 'reception') return denied()
  return changePatient(patientId, (patient) => {
    if (!patient.clinicalNotes.some(({ id }) => id === noteId)) return failure('Evolução clínica não encontrada.')
    return savePatient(getDentalState(), {
      ...patient, clinicalNotes: patient.clinicalNotes.filter(({ id }) => id !== noteId),
    })
  })
}

function saveAppointment(state: DentalState, appointment: Appointment, waitlistId?: string): StoreResult<Appointment> {
  if (!isAppointment(appointment)) return failure('Informe uma data e um horário válidos dentro do mesmo dia.')
  if (!hasPatient(state, appointment.patientId) || !hasDentist(state, appointment.dentistId)) {
    return failure('Selecione um paciente e um profissional cadastrados.')
  }
  if (hasAppointmentConflict(state.appointments, appointment, appointment.id)) {
    return failure('O profissional já tem um agendamento nesse horário. Escolha outro horário.')
  }
  if (hasAppointmentConflict(state.appointments, appointment, appointment.id, 'chair')) {
    return failure('A cadeira selecionada já está ocupada nesse horário.')
  }
  const block = state.scheduleBlocks.find((entry) => overlapsBlock(entry, appointment))
  if (block) return failure('Horário bloqueado na agenda: ' + block.reason + '.')
  if (waitlistId && !state.waitlist.some((entry) => entry.id === waitlistId && entry.patientId === appointment.patientId)) {
    return failure('O encaixe não está mais disponível para este paciente.')
  }
  return commit({
    ...state, appointments: upsert(state.appointments, appointment),
    waitlist: waitlistId && appointment.status !== 'cancelado'
      ? state.waitlist.filter(({ id }) => id !== waitlistId)
      : state.waitlist,
  }, appointment)
}

function createAppointment(input: AppointmentInput, waitlistId?: string): StoreResult<Appointment> {
  const state = getDentalState()
  const index = state.dentists.findIndex(({ id }) => id === input.dentistId)
  const chair = input.chair ?? CHAIRS[Math.max(0, index) % CHAIRS.length] ?? CHAIRS[0]
  return saveAppointment(state, {
    ...input, id: generateId('agenda'), status: input.status ?? 'agendado', chair,
  }, waitlistId)
}

function updateAppointment(id: string, changes: Partial<AppointmentInput>): StoreResult<Appointment> {
  const state = getDentalState()
  const appointment = state.appointments.find((entry) => entry.id === id)
  if (!appointment) return failure('Agendamento não encontrado.')
  return saveAppointment(state, { ...appointment, ...changes, id })
}

function setAppointmentStatus(id: string, status: Appointment['status']): StoreResult<Appointment> {
  return updateAppointment(id, { status })
}

function savePlan(state: DentalState, plan: TreatmentPlan): StoreResult<TreatmentPlan> {
  if (state.activeRole === 'reception') return denied()
  if (!isTreatmentPlan(plan)) return failure('Confira o título, os itens, o desconto e o número de parcelas.')
  if (!hasPatient(state, plan.patientId)) return failure('Selecione um paciente cadastrado.')
  if (plan.items.some((item) =>
    !hasDentist(state, item.dentistId) || !state.procedures.some(({ id }) => id === item.procedureId),
  )) return failure('Selecione um procedimento do catálogo e um profissional cadastrado para cada item.')

  return commit({ ...state, treatmentPlans: upsert(state.treatmentPlans, plan) }, plan)
}

function buildItems(inputs: TreatmentItemInput[], existing: TreatmentItem[] = []): TreatmentItem[] {
  return inputs.map((item) => ({
    ...item,
    id: item.id ?? generateId('item'),
    status: item.status ?? existing.find(({ id }) => id === item.id)?.status ?? 'planejado',
  }))
}

function createTreatmentPlan(input: TreatmentPlanInput): StoreResult<TreatmentPlan> {
  return savePlan(getDentalState(), {
    ...input, id: generateId('plano'), createdAt: new Date().toISOString(),
    status: 'orcamento', items: buildItems(input.items),
  })
}

function updateTreatmentPlan(
  id: string,
  changes: Partial<Omit<TreatmentPlanInput, 'patientId' | 'notes'>> & { notes?: string | null },
): StoreResult<TreatmentPlan> {
  const state = getDentalState()
  const plan = state.treatmentPlans.find((entry) => entry.id === id)
  if (!plan) return failure('Plano de tratamento não encontrado.')

  const { items, notes, ...terms } = changes
  const updated = { ...plan, ...terms, items: items ? buildItems(items, plan.items) : plan.items }
  if (notes === null) delete updated.notes
  else if (notes !== undefined) updated.notes = notes
  // As parcelas emitidas registram os valores vigentes no momento da aprovação.
  return savePlan(state, updated)
}

function setTreatmentItemStatus(
  planId: string,
  itemId: string,
  status: TreatmentItem['status'],
): StoreResult<TreatmentPlan> {
  const state = getDentalState()
  const plan = state.treatmentPlans.find((entry) => entry.id === planId)
  if (!plan) return failure('Plano de tratamento não encontrado.')
  const item = plan.items.find((entry) => entry.id === itemId)
  if (!item || !isTreatmentItemStatus(status)) return failure('Confira o item e o status do tratamento.')

  const items = upsert(plan.items, { ...item, status })
  return savePlan(state, { ...plan, items })
}

function approveTreatmentPlan(
  planId: string,
  paymentMethod: FinancialTransaction['paymentMethod'] = 'pix',
): StoreResult<TreatmentPlan> {
  const state = getDentalState()
  if (state.activeRole === 'reception') return denied()
  const plan = state.treatmentPlans.find((entry) => entry.id === planId)
  if (!plan) return failure('Orçamento não encontrado.')
  if (plan.status !== 'orcamento') return failure('Somente orçamentos em aberto podem ser aprovados.')
  if (!plan.items.length) return failure('Adicione um procedimento antes de aprovar o orçamento.')
  if (!isPaymentMethod(paymentMethod)) return failure('Selecione uma forma de pagamento válida.')

  const now = new Date()
  if (!isCalendarDate(addCalendarMonths(now, plan.installments))) {
    return failure('O prazo de parcelamento ultrapassa o intervalo de datas disponível.')
  }

  const cents = toCents(calculatePlanTotals(plan).netTotal)
  const base = Math.floor(cents / plan.installments)
  const remainder = cents % plan.installments
  const installments = Array.from({ length: plan.installments }, (_, index): FinancialTransaction => ({
    id: generateId('fin'),
    type: 'receita',
    category: 'Tratamento odontológico',
    description: `${plan.title} — parcela ${index + 1}/${plan.installments}`,
    amount: (base + Number(index < remainder)) / 100,
    dueDate: addCalendarMonths(now, index + 1),
    status: 'pendente',
    paymentMethod,
    patientId: plan.patientId,
    treatmentPlanId: plan.id,
  }))

  const approved: TreatmentPlan = { ...plan, status: 'aprovado' }
  return commit({
    ...state,
    treatmentPlans: upsert(state.treatmentPlans, approved),
    transactions: [...state.transactions, ...installments],
  }, approved)
}

function createTransaction(input: TransactionInput): StoreResult<FinancialTransaction> {
  const state = getDentalState()
  if (state.activeRole !== 'admin') return denied()
  const status = input.status ?? (input.dueDate < localDateISO(new Date()) ? 'atrasado' : 'pendente')
  const transaction: FinancialTransaction = { ...input, id: generateId('fin'), status }
  if (status === 'pago') transaction.paidAt ??= new Date().toISOString()
  if (!isTransaction(transaction)) return failure('Confira os valores, as datas e o status do lançamento.')

  if (transaction.patientId !== undefined && !hasPatient(state, transaction.patientId)) {
    return failure('Paciente do lançamento não encontrado.')
  }
  if (transaction.treatmentPlanId !== undefined) {
    const plan = state.treatmentPlans.find(({ id }) => id === transaction.treatmentPlanId)
    if (!plan || (transaction.patientId !== undefined && transaction.patientId !== plan.patientId)) {
      return failure('O plano de tratamento não corresponde ao paciente do lançamento.')
    }
    transaction.patientId = plan.patientId
  }
  transaction.amount = toCents(transaction.amount) / 100
  return commit({ ...state, transactions: [...state.transactions, transaction] }, transaction)
}

function markTransactionPaid(
  id: string,
  paidAt = new Date().toISOString(),
): StoreResult<FinancialTransaction> {
  const state = getDentalState()
  if (state.activeRole === 'dentist') return denied()
  const transaction = state.transactions.find((entry) => entry.id === id)
  if (!transaction) return failure('Lançamento financeiro não encontrado.')
  if (state.activeRole === 'reception' && transaction.type !== 'receita') return denied()
  if (transaction.status === 'pago') return { ok: true, data: transaction }

  const paid: FinancialTransaction = { ...transaction, status: 'pago', paidAt }
  if (!isTransaction(paid)) return failure('Informe uma data de pagamento válida.')
  return commit({ ...state, transactions: upsert(state.transactions, paid) }, paid)
}

function createDocument(input: Omit<ClinicalDocument, 'id' | 'createdAt'>): StoreResult<ClinicalDocument> {
  const state = getDentalState()
  if (state.activeRole === 'reception') return denied()
  const document: ClinicalDocument = {
    ...input, id: generateId('documento'), createdAt: new Date().toISOString(),
  }
  if (!isClinicalDocument(document) || !hasPatient(state, document.patientId) || !hasDentist(state, document.dentistId)) {
    return failure('Confira o paciente, o profissional e o conteúdo do documento.')
  }
  return commit({ ...state, documents: [...state.documents, document] }, document)
}

function setActiveRole(activeRole: AccessRole): StoreResult<AccessRole> {
  if (!isAccessRole(activeRole)) return failure('Selecione um perfil válido.')
  return commit({ ...getDentalState(), activeRole }, activeRole)
}

function setActiveDentist(activeDentistId: string): StoreResult<string> {
  const state = getDentalState()
  if (state.activeRole !== 'dentist') return denied()
  if (!hasDentist(state, activeDentistId)) return failure('Dentista não encontrado.')
  return commit({ ...state, activeDentistId }, activeDentistId)
}

function updateClinic(changes: Partial<DentalState['clinic']>): StoreResult<DentalState['clinic']> {
  const state = getDentalState()
  if (state.activeRole !== 'admin') return denied()
  const clinic = { ...state.clinic, ...changes }
  if (!isClinic(clinic)) return failure('Confira os dados da clínica e a meta de vendas.')
  return commit({ ...state, clinic }, clinic)
}

function saveDentist(input: Omit<Dentist, 'id'>, id?: string): StoreResult<Dentist> {
  const state = getDentalState()
  if (state.activeRole !== 'admin') return denied()
  if (id && !hasDentist(state, id)) return failure('Dentista não encontrado.')
  const dentist = { ...input, id: id ?? generateId('dentista') }
  if (!isDentist(dentist) || state.dentists.some((entry) => entry.id !== id && entry.cro === dentist.cro)) {
    return failure('Confira o CRO e o percentual de comissão do profissional.')
  }
  return commit({ ...state, dentists: upsert(state.dentists, dentist) }, dentist)
}

function deleteDentist(id: string): StoreResult<undefined> {
  const state = getDentalState()
  if (state.activeRole !== 'admin') return denied()
  const records = [...state.appointments, ...state.documents, ...state.scheduleBlocks, ...state.waitlist, ...state.crmLeads]
  const referenced = records.some((record) => record.dentistId === id) ||
    state.treatmentPlans.some((plan) => plan.items.some((item) => item.dentistId === id)) ||
    state.patients.some((patient) => [...patient.clinicalNotes, ...patient.hofRecords].some((record) => record.dentistId === id))
  if (referenced) return failure('Este dentista está vinculado a registros da clínica.')
  return remove('dentists', id)
}

function saveProcedure(input: Omit<ProcedureCatalogItem, 'id'>, id?: string): StoreResult<ProcedureCatalogItem> {
  const state = getDentalState()
  if (state.activeRole !== 'admin') return denied()
  if (id && !state.procedures.some((entry) => entry.id === id)) return failure('Procedimento não encontrado.')
  const procedure = { ...input, id: id ?? generateId('procedimento') }
  if (!isProcedure(procedure) || state.procedures.some((entry) => entry.id !== id && entry.code === procedure.code)) {
    return failure('Confira os dados e o código do procedimento.')
  }
  return commit({ ...state, procedures: upsert(state.procedures, procedure) }, procedure)
}

function deleteProcedure(id: string): StoreResult<undefined> {
  const state = getDentalState()
  if (state.activeRole !== 'admin') return denied()
  if (state.treatmentPlans.some((plan) => plan.items.some((item) => item.procedureId === id))) {
    return failure('Este procedimento está vinculado a um plano de tratamento.')
  }
  return remove('procedures', id)
}

function setPatientTracking(
  patientId: string,
  changes: { returnDueDate?: string | null; referredByPatientId?: string | null; ortho?: OrthodonticCare | null },
): StoreResult<Patient> {
  const state = getDentalState()
  if (state.activeRole === 'reception' && changes.ortho !== undefined) return denied()
  return changePatient(patientId, (patient) => {
    const updated = { ...patient }
    if (changes.returnDueDate === null) delete updated.returnDueDate
    else if (changes.returnDueDate !== undefined) updated.returnDueDate = changes.returnDueDate
    if (changes.referredByPatientId === null) delete updated.referredByPatientId
    else if (changes.referredByPatientId !== undefined) updated.referredByPatientId = changes.referredByPatientId
    if (changes.ortho === null) delete updated.ortho
    else if (changes.ortho !== undefined) updated.ortho = changes.ortho
    if (!isPatient(updated)) return failure('Confira os dados do retorno e do acompanhamento ortodôntico.')
    return savePatient(state, updated)
  })
}

function getReferrals(patientId: string): StoreResult<Patient[]> {
  const state = getDentalState()
  if (state.activeRole === 'dentist') return denied()
  if (!hasPatient(state, patientId)) return failure('Paciente não encontrado.')
  return { ok: true, data: state.patients.filter((patient) => patient.referredByPatientId === patientId) }
}

function saveHofRecord(patientId: string, input: Omit<HofRecord, 'id'>, id?: string): StoreResult<Patient> {
  const state = getDentalState()
  if (state.activeRole === 'reception') return denied()
  const record = { ...input, id: id ?? generateId('hof') }
  if (!isHofRecord(record) || !hasDentist(state, record.dentistId)) return failure('Confira os dados do faceograma.')
  return changePatient(patientId, (patient) => {
    if (id && !patient.hofRecords.some((entry) => entry.id === id)) return failure('Registro de HOF não encontrado.')
    return savePatient(state, { ...patient, hofRecords: upsert(patient.hofRecords, record) })
  })
}

function saveAttachment(patientId: string, input: Omit<PatientAttachment, 'id'>, id?: string): StoreResult<Patient> {
  const state = getDentalState()
  if (state.activeRole === 'reception' && id !== undefined) return denied()
  const attachment = { ...input, id: id ?? generateId('imagem') }
  if (!isAttachment(attachment)) return failure('Informe um título e uma imagem PNG, JPEG, WebP ou GIF válida.')
  return changePatient(patientId, (patient) => {
    if (id && !patient.attachments.some((entry) => entry.id === id)) return failure('Imagem não encontrada.')
    return savePatient(state, { ...patient, attachments: upsert(patient.attachments, attachment) })
  })
}

function deletePatientRecord(patientId: string, key: 'hofRecords' | 'attachments', id: string): StoreResult<Patient> {
  const state = getDentalState()
  if (state.activeRole === 'reception') return denied()
  return changePatient(patientId, (patient) => {
    if (!patient[key].some((entry) => entry.id === id)) return failure('Registro não encontrado no prontuário.')
    return savePatient(state, { ...patient, [key]: patient[key].filter((entry) => entry.id !== id) })
  })
}

function signDocument(id: string, signatureDataUrl: string | null): StoreResult<ClinicalDocument> {
  const state = getDentalState()
  if (state.activeRole === 'reception') return denied()
  const document = state.documents.find((entry) => entry.id === id)
  if (!document) return failure('Documento não encontrado.')
  const signed = { ...document, signatureDataUrl }
  if (signatureDataUrl === null) delete signed.signedAt
  else signed.signedAt = new Date().toISOString()
  if (!isClinicalDocument(signed)) return failure('A imagem de assinatura é inválida.')
  return commit({ ...state, documents: upsert(state.documents, signed) }, signed)
}

function updateDocument(
  id: string,
  changes: Partial<Pick<ClinicalDocument, 'content' | 'daysOff' | 'cid'>>,
): StoreResult<ClinicalDocument> {
  const state = getDentalState()
  if (state.activeRole === 'reception') return denied()
  const existing = state.documents.find((entry) => entry.id === id)
  if (!existing) return failure('Documento não encontrado.')
  const document = { ...existing, ...changes }
  if (document.signatureDataUrl && (document.content !== existing.content ||
      document.daysOff !== existing.daysOff || document.cid !== existing.cid)) {
    document.signatureDataUrl = null
    delete document.signedAt
  }
  if (!isClinicalDocument(document)) return failure('Confira os dados do documento.')
  return commit({ ...state, documents: upsert(state.documents, document) }, document)
}

function saveScheduleBlock(input: Omit<ScheduleBlock, 'id'>, id?: string): StoreResult<ScheduleBlock> {
  const state = getDentalState()
  if (id && !state.scheduleBlocks.some((entry) => entry.id === id)) return failure('Bloqueio não encontrado.')
  const block = { ...input, id: id ?? generateId('bloqueio') }
  if (!isScheduleBlock(block) || (block.dentistId !== undefined && !hasDentist(state, block.dentistId))) {
    return failure('Informe o motivo, a data e um intervalo de horário válido.')
  }
  if (state.appointments.some((appointment) => overlapsBlock(block, appointment))) {
    return failure('Já existe uma consulta nesse intervalo. Reagende a consulta antes de bloquear.')
  }
  return commit({ ...state, scheduleBlocks: upsert(state.scheduleBlocks, block) }, block)
}

function saveWaitlistEntry(input: Omit<WaitlistEntry, 'id' | 'createdAt'>, id?: string): StoreResult<WaitlistEntry> {
  const state = getDentalState()
  const existing = state.waitlist.find((entry) => entry.id === id)
  if (id && !existing) return failure('Encaixe não encontrado.')
  const entry = { ...input, id: id ?? generateId('espera'), createdAt: existing?.createdAt ?? new Date().toISOString() }
  if (!isWaitlistEntry(entry) || !hasPatient(state, entry.patientId) ||
      (entry.dentistId !== undefined && !hasDentist(state, entry.dentistId))) return failure('Confira os dados do encaixe.')
  if (state.waitlist.some((item) => item.id !== id && item.patientId === entry.patientId && item.dentistId === entry.dentistId)) {
    return failure('O paciente já está na fila para essa preferência de profissional.')
  }
  return commit({ ...state, waitlist: upsert(state.waitlist, entry) }, entry)
}

function saveCrmLead(input: Omit<CrmLead, 'id' | 'createdAt' | 'lastContactAt'> & { lastContactAt?: string }, id?: string): StoreResult<CrmLead> {
  const state = getDentalState()
  if (state.activeRole === 'dentist') return denied()
  const existing = state.crmLeads.find((entry) => entry.id === id)
  if (id && !existing) return failure('Oportunidade não encontrada.')
  const now = new Date().toISOString()
  const lead = { ...input, id: id ?? generateId('lead'), createdAt: existing?.createdAt ?? now, lastContactAt: input.lastContactAt ?? existing?.lastContactAt ?? now }
  if (!isCrmLead(lead) || (lead.patientId !== undefined && !hasPatient(state, lead.patientId)) ||
      (lead.dentistId !== undefined && !hasDentist(state, lead.dentistId))) return failure('Confira os dados da oportunidade.')
  return commit({ ...state, crmLeads: upsert(state.crmLeads, lead) }, lead)
}

function moveCrmLead(id: string, stage: CrmLead['stage']): StoreResult<CrmLead> {
  const state = getDentalState()
  if (state.activeRole === 'dentist') return denied()
  const lead = state.crmLeads.find((entry) => entry.id === id)
  if (!lead) return failure('Oportunidade não encontrada.')
  return saveCrmLead({ ...lead, stage }, id)
}

function saveInventoryItem(input: Omit<InventoryItem, 'id' | 'quantity'> & { quantity?: number }, id?: string): StoreResult<InventoryItem> {
  const state = getDentalState()
  if (state.activeRole === 'dentist') return denied()
  const existing = state.inventory.find((entry) => entry.id === id)
  if (id && !existing) return failure('Insumo não encontrado.')
  const item = { ...input, id: id ?? generateId('insumo'), quantity: input.quantity ?? existing?.quantity ?? 0 }
  if (!isInventoryItem(item) || state.inventory.some((entry) => entry.id !== id && entry.sku.trim().toLowerCase() === item.sku.trim().toLowerCase())) {
    return failure('Confira os dados do insumo e use um SKU único.')
  }
  const difference = Number((item.quantity - (existing?.quantity ?? 0)).toPrecision(15))
  const movement: InventoryMovement | undefined = difference === 0 ? undefined : {
    id: generateId('mov'), itemId: item.id, type: difference > 0 ? 'entrada' : 'saida',
    quantity: Math.abs(difference), dateISO: new Date().toISOString(),
    reason: existing ? 'Ajuste de saldo do cadastro' : 'Saldo inicial',
  }
  return commit({
    ...state, inventory: upsert(state.inventory, item),
    inventoryMovements: movement ? [...state.inventoryMovements, movement] : state.inventoryMovements,
  }, item)
}

function addInventoryMovement(input: Omit<InventoryMovement, 'id' | 'dateISO'> & { dateISO?: string }): StoreResult<InventoryMovement> {
  const state = getDentalState()
  if (state.activeRole === 'dentist' && input.type !== 'saida') return denied()
  const reason = state.activeRole === 'dentist' ? 'Uso clínico — ' + input.reason : input.reason
  if (!input.reason.trim()) return failure('Informe o motivo da movimentação.')
  const movement = { ...input, reason, id: generateId('mov'), dateISO: input.dateISO ?? new Date().toISOString() }
  const item = state.inventory.find(({ id }) => id === input.itemId)
  if (!item || !isInventoryMovement(movement)) return failure('Informe o insumo, o motivo e uma quantidade positiva.')
  if (movement.type === 'saida' && movement.quantity > item.quantity) return failure('Saldo insuficiente para esta saída.')
  const quantity = movement.type === 'entrada' ? item.quantity + movement.quantity : item.quantity - movement.quantity
  const updated = { ...item, quantity: Number(quantity.toPrecision(15)) }
  if (!isInventoryItem(updated)) return failure('A quantidade final ultrapassa o limite do estoque.')
  return commit({
    ...state, inventory: upsert(state.inventory, updated), inventoryMovements: [...state.inventoryMovements, movement],
  }, movement)
}

function deleteInventoryItem(id: string): StoreResult<undefined> {
  const state = getDentalState()
  if (state.activeRole === 'dentist') return denied()
  if (state.inventoryMovements.some((entry) => entry.itemId === id)) return failure('O insumo possui histórico de movimentações.')
  return remove('inventory', id)
}

function getDentistCommissions(): StoreResult<NonNullable<ReturnType<typeof commissionReport>>[]> {
  const state = getDentalState()
  if (state.activeRole === 'reception') return denied()
  const dentists = state.activeRole === 'dentist' ? [sessionDentist(state)].filter((entry) => entry !== undefined) : state.dentists
  const data = dentists.map(({ id }) => commissionReport(state, id)).filter((entry) => entry !== undefined)
  return { ok: true, data }
}

function exportBackup(): StoreResult<string> {
  const state = getDentalState()
  return state.activeRole === 'admin' ? { ok: true, data: JSON.stringify(state, null, 2) } : denied()
}

function importBackup(json: string): StoreResult<DentalState> {
  if (getDentalState().activeRole !== 'admin') return denied()
  const parsed = parseDentalState(json)
  if (!parsed) return failure('O arquivo não contém um backup válido do NVX Dental Pro.')
  const next = completeOdontograms({ ...parsed, activeRole: 'admin' })
  return commit(next, next)
}

function resetToSeed(): StoreResult<DentalState> {
  if (getDentalState().activeRole !== 'admin') return denied()
  const next = createSeedData()
  return commit(next, next)
}

export const dentalActions = {
  createPatient, updatePatient, updateAnamnesis, updateOdontogram, addClinicalNote, removeClinicalNote,
  updateToothDetails,
  createAppointment, updateAppointment, setAppointmentStatus,
  deleteAppointment: (id: string) => remove('appointments', id),
  createTreatmentPlan, updateTreatmentPlan, setTreatmentItemStatus, approveTreatmentPlan,
  createTransaction, markTransactionPaid,
  deleteTransaction: (id: string) => remove('transactions', id),
  createDocument,
  deleteDocument: (id: string) => remove('documents', id),
  signDocument, updateDocument,
  setActiveRole, setActiveDentist, updateClinic, saveDentist, deleteDentist, saveProcedure, deleteProcedure, getDentistCommissions,
  setPatientTracking, getReferrals, saveHofRecord, saveAttachment,
  deleteHofRecord: (patientId: string, id: string) => deletePatientRecord(patientId, 'hofRecords', id),
  deleteAttachment: (patientId: string, id: string) => deletePatientRecord(patientId, 'attachments', id),
  saveScheduleBlock,
  deleteScheduleBlock: (id: string) => remove('scheduleBlocks', id),
  saveWaitlistEntry,
  deleteWaitlistEntry: (id: string) => remove('waitlist', id),
  saveCrmLead, moveCrmLead,
  deleteCrmLead: (id: string) => remove('crmLeads', id),
  saveInventoryItem, addInventoryMovement, deleteInventoryItem,
  exportBackup, importBackup, resetToSeed,
}

export function useDentalStore() {
  const state = useSyncExternalStore(subscribe, getDentalState, () => seedData)
  return { state, ...dentalActions }
}
