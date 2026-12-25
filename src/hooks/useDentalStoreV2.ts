import type {
  TreatmentPlanV2,
  TreatmentItemStatusV2,
  ToothConditionV2,
  ToothFaceV2,
} from '../types/dentalFoundation'
import { atNoon, fdi, totals } from '../utils/dentalEngine'
import { localDateISO, addCalendarMonths } from '../utils/format'
import { useRef, useState, useEffect } from 'react'
import type {
  DentalStateV2,
  AppointmentV2,
  AppointmentStatusV2,
  ScheduleBlockV2,
  WaitlistEntryV2,
  PatientV2,
  ToothRecordV2,
  ClinicalNoteV2,
  FinancialTransactionV2,
  AnamnesisAlert,
  UserRole,
} from '../types/dentalFoundation'
import {
  generateId,
  checkSlotConflict,
  timeToMinutes,
  activeVisit,
  getPatientPendingBalance,
} from '../utils/dentalEngine'
import { seedDataV2 } from '../data/seedDataV2'
import { validateDentalState } from '../utils/validateDentalState'
import { downloadFile } from '../utils/exportCsv'
import { isCalendarDate } from '../utils/format'

const key = 'nvx-dental-pro-v2'
function load() {
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const input: unknown = JSON.parse(raw)
      if (validateDentalState(input)) return input
    }
  } catch {
    return seedDataV2()
  }
  return seedDataV2()
}
export type Result = { ok: boolean; error?: string; id?: string }
const fail = (error: string): Result => ({ ok: false, error })
const denied = () => fail('Seu perfil não permite esta ação.')
const missing = () => fail('Registro não encontrado. Atualize a agenda.')
const conflict = () => fail('Horário ocupado. Escolha outra faixa na agenda.')
const now = () => new Date().toISOString()
const code = (prefix: string) =>
  prefix + '-' + new Date().getFullYear() + '-' + generateId('').slice(1, 7).toUpperCase()
type Input<T> = Omit<T, 'id'>
export type VisitInput = Omit<
  AppointmentV2,
  'id' | 'code' | 'chairName' | 'status' | 'startedAt' | 'arrivedAt' | 'finishedAt'
> &
  Partial<Pick<AppointmentV2, 'chairName' | 'status'>>
type Options = { allowOverbooking?: boolean }
function transition(a: AppointmentV2, status: AppointmentStatusV2) {
  const prior = a.status
  a.status = status
  if (status === 'agendado' && status !== prior) a.whatsappConfirmed = false
  if (!['sala_espera', 'em_atendimento', 'finalizado'].includes(status)) delete a.arrivedAt
  if (!['em_atendimento', 'finalizado'].includes(status)) delete a.startedAt
  if (status !== 'finalizado') delete a.finishedAt
  if (status === prior) return
  if (status === 'sala_espera') a.arrivedAt = now()
  if (status === 'em_atendimento') a.startedAt = now()
  if (status === 'finalizado') a.finishedAt = now()
}
export function useDentalStoreV2() {
  const [data, setData] = useState(load)
  const ref = useRef(data)
  useEffect(() => {
    try {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(ref.current))
    } catch {
      /* O modo somente leitura permanece disponível. As mutações retornam o erro. */
    }
  }, [])
  const admin = () => ref.current.activeRole === 'clinic_admin'
  const clinical = () => ref.current.activeRole !== 'reception'
  const office = () => ref.current.activeRole !== 'dentist'
  const owns = (id: string) => office() || ref.current.activeDentistId === id
  function save(next: DentalStateV2, id?: string): Result {
    if (!validateDentalState(next))
      return fail('Dados inválidos ou vinculados a outros registros. Revise os campos.')
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      return fail('Não foi possível salvar. Verifique o espaço e as permissões do navegador.')
    }
    ref.current = next
    setData(next)
    return id ? { ok: true, id } : { ok: true }
  }
  const commit = (patch: Partial<DentalStateV2>, id?: string) => save({ ...ref.current, ...patch }, id)
  function crud<T extends { id: string }>(
    get: (s: DentalStateV2) => T[],
    put: (list: Array<Input<T> & { id: string }>) => Partial<DentalStateV2>,
    allowed: () => boolean,
    prefix: string,
    guard: (item: Input<T>) => boolean = () => true,
  ) {
    const list = () => get(ref.current)
    return {
      create(payload: Input<T>) {
        const id = generateId(prefix)
        const item = { ...payload, id }
        if (!allowed() || !guard(item)) return denied()
        return commit(put([...list(), item]), id)
      },
      update(id: string, patch: Partial<Input<T>>) {
        const old = list().find((x) => x.id === id)
        if (!old) return missing()
        const item = { ...old, ...patch, id }
        if (!allowed() || !guard(old) || !guard(item)) return denied()
        return commit(put(list().map((x) => (x.id === id ? item : x))), id)
      },
      remove(id: string) {
        const old = list().find((x) => x.id === id)
        if (!old) return missing()
        if (!allowed() || !guard(old)) return denied()
        return commit(put(list().filter((x) => x.id !== id)), id)
      },
    }
  }
  const patients = crud(
    (s) => s.patients,
    (patients) => ({ patients }),
    office,
    'pac',
  )
  const labs = crud(
    (s) => s.labOrders,
    (labOrders) => ({ labOrders }),
    () => true,
    'lab',
    (l) => owns(l.dentistId),
  )
  const dentists = crud(
    (s) => s.dentists,
    (dentists) => ({
      dentists,
      activeDentistId:
        dentists.find((d) => d.active && d.id === ref.current.activeDentistId)?.id ??
        dentists.find((d) => d.active)?.id ??
        '',
    }),
    admin,
    'den',
  )
  const procedures = crud(
    (s) => s.catalog,
    (catalog) => ({ catalog }),
    admin,
    'pro',
  )
  const finance = crud(
    (s) => s.transactions,
    (transactions) => ({ transactions }),
    office,
    'fin',
    (t) => admin() || t.kind === 'receita',
  )
  const queue = crud(
    (s) => s.waitlist,
    (waitlist) => ({ waitlist }),
    office,
    'fila',
  )
  const notes = crud(
    (s) => s.clinicalNotes,
    (clinicalNotes) => ({ clinicalNotes }),
    clinical,
    'nota',
    (n) => owns(n.dentistId),
  )
  function writeVisit(payload: VisitInput, options: Options = {}, old?: AppointmentV2, waitId?: string) {
    const s = ref.current
    if (!owns(payload.dentistId) || (old && !owns(old.dentistId))) return denied()
    const d = s.dentists.find((x) => x.id === payload.dentistId && x.active)
    if (
      !d ||
      !s.patients.some((p) => p.id === payload.patientId && p.active) ||
      !payload.procedureSummary.trim()
    )
      return fail('Selecione paciente, dentista e procedimento.')
    const start = timeToMinutes(payload.startTime)
    if (
      !isCalendarDate(payload.date) ||
      !Number.isFinite(start) ||
      start < 420 ||
      start + payload.durationMinutes > 1200 ||
      payload.durationMinutes < 15 ||
      payload.durationMinutes > 240
    )
      return fail('Use um horário entre 07:00 e 20:00 e duração de 15 a 240 minutos.')
    const a: AppointmentV2 = {
      ...payload,
      id: old?.id ?? generateId('agd'),
      code: old?.code ?? code('AGD'),
      chairName: d.chairName,
      status: old?.status ?? 'agendado',
    }
    transition(
      a,
      payload.status ?? (a.whatsappConfirmed && a.status === 'agendado' ? 'confirmado' : a.status),
    )
    const slot = { ...a, ignoreAppointmentId: a.id }
    const moved =
      !old ||
      old.patientId !== a.patientId ||
      old.date !== a.date ||
      old.startTime !== a.startTime ||
      old.dentistId !== a.dentistId ||
      old.durationMinutes !== a.durationMinutes
    const restore =
      old && (!activeVisit(old) || old.status === 'finalizado') && activeVisit(a) && a.status !== 'finalizado'
    if (
      (moved || restore || (old?.type === 'urgencia' && a.type !== 'urgencia')) &&
      checkSlotConflict(s.appointments, s.blocks, slot)
    ) {
      if (
        !office() ||
        a.type !== 'urgencia' ||
        options.allowOverbooking !== true ||
        checkSlotConflict([], s.blocks, slot)
      )
        return conflict()
    }
    return commit(
      {
        appointments: old ? s.appointments.map((x) => (x.id === a.id ? a : x)) : [...s.appointments, a],
        waitlist: s.waitlist.filter((w) => w.id !== waitId),
      },
      a.id,
    )
  }
  function updateAppointment(id: string, patch: Partial<VisitInput>, options?: Options) {
    const old = ref.current.appointments.find((a) => a.id === id)
    return old ? writeVisit({ ...old, ...patch }, options, old) : missing()
  }
  function block(payload: Input<ScheduleBlockV2>, all = false, id?: string) {
    const s = ref.current,
      old = s.blocks.find((b) => b.id === id)
    if (id && !old) return missing()
    if ((all && !office()) || !owns(payload.dentistId) || (old && !owns(old.dentistId))) return denied()
    const targets = s.dentists.filter((d) => d.active && (all || d.id === payload.dentistId))
    const start = timeToMinutes(payload.startTime)
    if (
      !targets.length ||
      !payload.reason.trim() ||
      !isCalendarDate(payload.date) ||
      !(start >= 420 && start + payload.durationMinutes <= 1200 && payload.durationMinutes > 0)
    )
      return fail('Informe o motivo e um intervalo válido entre 07:00 e 20:00.')
    const blocks = s.blocks.filter((b) => b.id !== id)
    for (const d of targets) {
      const b = { ...payload, id: id ?? generateId('blq'), dentistId: d.id }
      if (checkSlotConflict(s.appointments, blocks, b))
        return fail('Conflito na agenda de ' + d.name + '. Escolha outro horário.')
      blocks.push(b)
    }
    return commit({ blocks }, blocks.at(-1)?.id)
  }
  function remove(key: 'blocks' | 'appointments', id: string) {
    const rows = ref.current[key],
      row = rows.find((x) => x.id === id)
    if (!row) return missing()
    if (!owns(row.dentistId)) return denied()
    return commit({ [key]: rows.filter((x) => x.id !== id) }, id)
  }
  function quickCreatePatient(p: {
    name: string
    phone: string
    cpf?: string
    insuranceName?: string
    anamnesisAlertLabel?: string
    anamnesisAlertSeverity?: AnamnesisAlert['severity']
  }) {
    if (!office()) return denied()
    const digits = p.cpf?.replace(/\D/g, '')
    if (p.name.trim().length < 3 || !/^\d{10,11}$/.test(p.phone.replace(/\D/g, '')))
      return fail('Informe nome e telefone com DDD, com 10 ou 11 dígitos.')
    if (p.cpf && digits?.length !== 11) return fail('Informe um CPF com 11 dígitos.')
    if (digits && ref.current.patients.some((x) => x.cpf.replace(/\D/g, '') === digits))
      return fail('CPF já cadastrado. Busque o paciente pelo nome.')
    return patients.create({
      name: p.name.trim(),
      phone: p.phone.trim(),
      cpf: p.cpf ?? '',
      insuranceName: p.insuranceName || 'Particular',
      code: code('PAC'),
      email: '',
      birthDate: '',
      active: true,
      createdAt: now(),
      anamnesisNotes: '',
      anamnesisAlerts: p.anamnesisAlertLabel?.trim()
        ? [
            {
              id: generateId('al'),
              label: p.anamnesisAlertLabel.trim(),
              severity: p.anamnesisAlertSeverity ?? 'atencao',
            },
          ]
        : [],
    })
  }
  function tooth(id: string, n: number, patch: Partial<ToothRecordV2>) {
    if (!clinical()) return denied()
    const s = ref.current
    if (!s.patients.some((p) => p.id === id) || !fdi.includes(n)) return missing()
    const rows = s.odontograms[id] ?? []
    const item = {
      faces: {},
      ...rows.find((t) => t.toothNumber === n),
      ...patch,
      toothNumber: n,
      updatedAt: now(),
    }
    return commit(
      { odontograms: { ...s.odontograms, [id]: [...rows.filter((t) => t.toothNumber !== n), item] } },
      id,
    )
  }
  function draft(p: Input<TreatmentPlanV2>, id?: string) {
    const s = ref.current,
      old = s.treatmentPlans.find((x) => x.id === id)
    if (!clinical() || old?.items.some((i) => !owns(i.dentistId)) || p.items.some((i) => !owns(i.dentistId)))
      return denied()
    if (id && old?.status !== 'rascunho') return fail('Somente rascunhos podem ser editados.')
    if (
      !p.title.trim() ||
      !p.items.length ||
      p.items.some(
        (i) =>
          i.price < 0 ||
          i.labCost < 0 ||
          !s.catalog.some((c) => c.id === i.procedureId) ||
          !s.dentists.some((d) => d.id === i.dentistId) ||
          (i.toothNumber !== undefined && !fdi.includes(i.toothNumber)),
      ) ||
      p.discount < 0 ||
      !Number.isInteger(p.installmentsCount) ||
      p.installmentsCount < 1 ||
      p.installmentsCount > 12
    )
      return fail('Revise o título, os itens e o parcelamento.')
    const plan: TreatmentPlanV2 = {
      ...p,
      id: id ?? generateId('orc'),
      status: 'rascunho',
      items: p.items.map((i) => ({ ...i, status: 'orcado' })),
    }
    return commit({ treatmentPlans: [plan, ...s.treatmentPlans.filter((x) => x.id !== id)] }, plan.id)
  }
  function payment(id: string, method?: NonNullable<FinancialTransactionV2['paymentMethod']>) {
    const s = ref.current,
      t = s.transactions.find((x) => x.id === id)
    if (!t) return missing()
    if (!office() || (!admin() && t.kind !== 'receita')) return denied()
    const row = { ...t }
    if (method) {
      row.status = 'pago'
      row.paidAt = now()
      row.paymentMethod = method
    } else {
      delete row.paidAt
      row.status = row.dueDate < localDateISO(new Date()) ? 'atrasado' : 'pendente'
    }
    return commit({ transactions: s.transactions.map((x) => (x.id === id ? row : x)) }, id)
  }
  function backup(raw: string, apply = false): Result {
    if (!admin()) return denied()
    try {
      const input: unknown = JSON.parse(raw),
        issues: string[] = []
      if (validateDentalState(input, issues)) return apply ? save(input) : { ok: true }
      return fail(
        issues[0] ??
          'Backup incompatível. Verifique a clínica, o perfil, o dentista ativo e os vínculos da versão 2.',
      )
    } catch {
      return fail('O arquivo não contém JSON válido.')
    }
  }
  const isDentist = data.activeRole === 'dentist'
  const state: DentalStateV2 =
    data.activeRole === 'clinic_admin'
      ? data
      : {
          ...data,
          ...(isDentist
            ? {
                transactions: [],
                appointments: data.appointments.filter((a) => a.dentistId === data.activeDentistId),
                blocks: data.blocks.filter((b) => b.dentistId === data.activeDentistId),
                waitlist: data.waitlist.filter((w) => !w.dentistId || w.dentistId === data.activeDentistId),
                labOrders: data.labOrders.filter((l) => l.dentistId === data.activeDentistId),
                dentists: data.dentists.map((d) =>
                  d.id === data.activeDentistId ? d : { ...d, commissionPercent: 0 },
                ),
              }
            : {
                dentists: data.dentists.map((d) => ({ ...d, commissionPercent: 0 })),
                transactions: data.transactions.filter((t) => t.kind === 'receita'),
              }),
        }
  const today = localDateISO(new Date())
  return {
    state: {
      ...state,
      transactions: state.transactions.map(
        (t): FinancialTransactionV2 =>
          t.status === 'pago' ? t : { ...t, status: t.dueDate < today ? 'atrasado' : 'pendente' },
      ),
      labOrders: admin() ? state.labOrders : state.labOrders.map((l) => ({ ...l, cost: 0 })),
    },
    hasPendingBalance: (id: string) => getPatientPendingBalance(id, ref.current.transactions) > 0,
    setActiveRole: (activeRole: UserRole) => commit({ activeRole }),
    setActiveDentistId: (activeDentistId: string) => commit({ activeDentistId }),
    createAppointment: (payload: VisitInput, options?: Options) => writeVisit(payload, options),
    updateAppointment,
    deleteAppointment: (id: string) => remove('appointments', id),
    updateAppointmentStatus: (id: string, status: AppointmentStatusV2) => updateAppointment(id, { status }),
    rescheduleAppointment: (
      id: string,
      patch: Pick<AppointmentV2, 'dentistId' | 'date' | 'startTime'> & { durationMinutes?: number },
    ) => updateAppointment(id, patch),
    toggleWhatsappConfirmed(id: string, value?: boolean) {
      const a = ref.current.appointments.find((x) => x.id === id)
      if (!a) return missing()
      const flag = value ?? !a.whatsappConfirmed
      return updateAppointment(id, {
        whatsappConfirmed: flag,
        status:
          flag && a.status === 'agendado'
            ? 'confirmado'
            : !flag && a.status === 'confirmado'
              ? 'agendado'
              : a.status,
      })
    },
    createScheduleBlock: (payload: Input<ScheduleBlockV2>, applyToAllDentists = false) =>
      block(payload, applyToAllDentists),
    updateScheduleBlock(id: string, patch: Partial<Input<ScheduleBlockV2>>) {
      const b = ref.current.blocks.find((x) => x.id === id)
      return b ? block({ ...b, ...patch }, false, id) : missing()
    },
    deleteScheduleBlock: (id: string) => remove('blocks', id),
    addWaitlistEntry: (p: Omit<WaitlistEntryV2, 'id' | 'createdAt'>) =>
      p.procedureSummary.trim() ? queue.create({ ...p, createdAt: now() }) : fail('Informe o procedimento.'),
    removeWaitlistEntry: queue.remove,
    convertWaitlistToAppointment(id: string, p: VisitInput, options?: Options) {
      const w = ref.current.waitlist.find((w) => w.id === id)
      if (!office() && (!owns(p.dentistId) || (w?.dentistId && !owns(w.dentistId)))) return denied()
      return w && w.patientId === p.patientId ? writeVisit(p, options, undefined, id) : missing()
    },
    quickCreatePatient,
    createPatient: (p: Input<PatientV2>) =>
      !admin() && (p.anamnesisNotes || p.anamnesisAlerts.length) ? denied() : patients.create(p),
    updatePatient(id: string, patch: Partial<Input<PatientV2>>) {
      if (!admin() && ('anamnesisAlerts' in patch || 'anamnesisNotes' in patch)) return denied()
      if (!office()) return denied()
      const old = ref.current.patients.find((p) => p.id === id)
      if (!old) return missing()
      const next = { ...old, ...patch, id }
      if (!next.nextRecallDate) delete next.nextRecallDate
      return commit({ patients: ref.current.patients.map((p) => (p.id === id ? next : p)) }, id)
    },
    togglePatientActive(id: string) {
      const p = ref.current.patients.find((x) => x.id === id)
      return p ? patients.update(id, { active: !p.active }) : missing()
    },
    deletePatient: patients.remove,
    updatePatientAnamnesis(id: string, patch: Pick<PatientV2, 'anamnesisAlerts' | 'anamnesisNotes'>) {
      if (!clinical()) return denied()
      if (!ref.current.patients.some((p) => p.id === id)) return missing()
      return commit(
        {
          patients: ref.current.patients.map((p) =>
            p.id === id
              ? { ...p, anamnesisNotes: patch.anamnesisNotes, anamnesisAlerts: patch.anamnesisAlerts }
              : p,
          ),
        },
        id,
      )
    },
    upsertToothRecord: (id: string, r: Omit<ToothRecordV2, 'updatedAt'>) => tooth(id, r.toothNumber, r),
    updateToothFace(id: string, n: number, face: ToothFaceV2, c: ToothConditionV2) {
      return tooth(id, n, {
        faces: { ...ref.current.odontograms[id]?.find((t) => t.toothNumber === n)?.faces, [face]: c },
      })
    },
    updateWholeTooth: (id: string, n: number, c: ToothConditionV2, notes?: string) =>
      tooth(id, n, { wholeTooth: c, faces: {}, ...(notes !== undefined ? { notes } : {}) }),
    resetTooth: (id: string, n: number) => tooth(id, n, { wholeTooth: 'saudavel', faces: {}, notes: '' }),
    addClinicalNote: (p: Input<ClinicalNoteV2>) =>
      p.toothNumbers?.some((n) => !fdi.includes(n)) ? fail('Dente FDI inválido.') : notes.create(p),
    deleteClinicalNote: notes.remove,
    createTreatmentPlan: (p: Input<TreatmentPlanV2>) => draft(p),
    updateTreatmentPlan(id: string, patch: Partial<Input<TreatmentPlanV2>>) {
      const p = ref.current.treatmentPlans.find((x) => x.id === id)
      return p ? draft({ ...p, ...patch, patientId: p.patientId }, id) : missing()
    },
    deleteTreatmentPlan(id: string) {
      const s = ref.current,
        p = s.treatmentPlans.find((x) => x.id === id)
      if (!p) return missing()
      if (!clinical() || p.items.some((i) => !owns(i.dentistId))) return denied()
      if (s.transactions.some((t) => t.treatmentPlanId === id && t.status === 'pago'))
        return fail('Há parcelas pagas neste plano.')
      return commit(
        {
          treatmentPlans: s.treatmentPlans.filter((x) => x.id !== id),
          transactions: s.transactions.filter((t) => t.treatmentPlanId !== id),
        },
        id,
      )
    },
    approveTreatmentPlan(
      id: string,
      o: {
        paymentMethod: NonNullable<FinancialTransactionV2['paymentMethod']>
        firstDueDate: string
        installmentsCount: number
        discount: number
      },
    ) {
      if (!office()) return denied()
      const s = ref.current,
        p = s.treatmentPlans.find((x) => x.id === id)
      if (!p) return missing()
      if (p.status !== 'rascunho' || s.transactions.some((t) => t.treatmentPlanId === id))
        return fail('Plano já aprovado ou faturado.')
      const { installmentsCount, discount, firstDueDate, paymentMethod } = o
      if (
        !p.items.length ||
        !isCalendarDate(firstDueDate) ||
        !Number.isInteger(installmentsCount) ||
        installmentsCount < 1 ||
        installmentsCount > 12 ||
        discount < 0
      )
        return fail('Revise os dados de pagamento.')
      const plan: TreatmentPlanV2 = {
        ...p,
        discount,
        installmentsCount,
        status: 'aprovado',
        items: p.items.map((i) => (i.status === 'orcado' ? { ...i, status: 'aprovado' } : i)),
      }
      const { first, each } = totals(plan)
      const rows = Array.from(
        { length: installmentsCount },
        (_, j): FinancialTransactionV2 => ({
          id: generateId('fin'),
          code: code('FIN'),
          patientId: p.patientId,
          treatmentPlanId: id,
          kind: 'receita',
          description: p.title + ' · ' + (j + 1) + '/' + installmentsCount,
          category: 'Tratamentos',
          paymentMethod,
          status: 'pendente',
          amount: j ? each : first,
          dueDate: addCalendarMonths(atNoon(firstDueDate), j),
        }),
      )
      return commit(
        {
          treatmentPlans: s.treatmentPlans.map((x) => (x.id === id ? plan : x)),
          transactions: [...s.transactions, ...rows],
        },
        id,
      )
    },
    updateTreatmentItemStatus(
      id: string,
      itemId: string,
      status: TreatmentItemStatusV2,
      o?: { createClinicalNote?: boolean; noteDescription?: string },
    ) {
      const s = ref.current,
        p = s.treatmentPlans.find((x) => x.id === id),
        i = p?.items.find((x) => x.id === itemId)
      if (!p || !i) return missing()
      if (!clinical() || !owns(i.dentistId)) return denied()
      if (p.status === 'rascunho') return fail('Aprove o plano antes de iniciar.')
      const item = { ...i, status }
      if (status === 'concluido') item.completedAt ??= now()
      else delete item.completedAt
      const items = p.items.map((x) => (x.id === itemId ? item : x)),
        active = items.filter((x) => x.status !== 'cancelado')
      const plan: TreatmentPlanV2 = {
        ...p,
        items,
        status:
          active.length && active.every((x) => x.status === 'concluido')
            ? 'concluido'
            : active.some((x) => ['em_execucao', 'concluido'].includes(x.status))
              ? 'em_andamento'
              : 'aprovado',
      }
      const clinicalNotes = [...s.clinicalNotes]
      if (status === 'concluido' && i.status !== status && o?.createClinicalNote)
        clinicalNotes.push({
          id: generateId('note'),
          patientId: p.patientId,
          dentistId: i.dentistId,
          date: localDateISO(new Date()),
          title: i.procedureName,
          description: o.noteDescription || 'Procedimento concluído · ' + p.code,
          toothNumbers: i.toothNumber ? [i.toothNumber] : [],
        })
      return commit(
        { clinicalNotes, treatmentPlans: s.treatmentPlans.map((x) => (x.id === id ? plan : x)) },
        id,
      )
    },
    createTransaction: finance.create,
    updateTransaction: finance.update,
    replaceTransaction(id: string, entry: Input<FinancialTransactionV2>) {
      const old = ref.current.transactions.find((t) => t.id === id)
      if (!old) return missing()
      if (!office() || (!admin() && (old.kind !== 'receita' || entry.kind !== 'receita'))) return denied()
      return commit(
        { transactions: ref.current.transactions.map((t) => (t.id === id ? { ...entry, id } : t)) },
        id,
      )
    },
    deleteTransaction: finance.remove,
    markTransactionPaid: (id: string, method: NonNullable<FinancialTransactionV2['paymentMethod']> = 'pix') =>
      payment(id, method),
    reopenTransaction: (id: string) => payment(id),
    createLabOrder: (p: Parameters<typeof labs.create>[0]) =>
      labs.create({ ...p, cost: admin() ? p.cost : 0 }),
    updateLabOrder: (id: string, p: Parameters<typeof labs.update>[1]) =>
      labs.update(
        id,
        admin() ? p : { ...p, cost: ref.current.labOrders.find((l) => l.id === id)?.cost ?? 0 },
      ),
    postponeRecall(id: string) {
      const patient = ref.current.patients.find((p) => p.id === id)
      if (!patient) return missing()
      if (!office() && patient.preferredDentistId !== ref.current.activeDentistId) return denied()
      const nextRecallDate = addCalendarMonths(
        atNoon(patient.nextRecallDate && patient.nextRecallDate > today ? patient.nextRecallDate : today),
        6,
      )
      return commit(
        { patients: ref.current.patients.map((p) => (p.id === id ? { ...p, nextRecallDate } : p)) },
        id,
      )
    },
    deleteLabOrder: labs.remove,
    createDentist: dentists.create,
    updateDentist: dentists.update,
    deleteDentist(id: string) {
      if (!admin()) return denied()
      const s = ref.current
      if (!s.dentists.some((d) => d.id !== id && d.active))
        return fail('Mantenha pelo menos um dentista ativo.')
      if (
        s.patients.some((p) => p.preferredDentistId === id) ||
        s.treatmentPlans.some((p) => p.items.some((i) => i.dentistId === id))
      )
        return fail('Dentista vinculado a pacientes ou planos. Inative o cadastro para manter o histórico.')
      return dentists.remove(id)
    },
    createProcedure: procedures.create,
    updateProcedure: procedures.update,
    deleteProcedure(id: string) {
      if (!admin()) return denied()
      if (ref.current.treatmentPlans.some((p) => p.items.some((i) => i.procedureId === id)))
        return fail('Procedimento vinculado a planos. Inative o item para manter o histórico.')
      return procedures.remove(id)
    },
    updateClinicSettings: (patch: Partial<DentalStateV2['clinic']>) =>
      admin() ? commit({ clinic: { ...ref.current.clinic, ...patch } }) : denied(),
    exportBackupJson(): Result {
      if (!admin()) return denied()
      downloadFile(
        'nvx-dental-pro-' + today + '.json',
        JSON.stringify(ref.current, null, 2),
        'application/json',
      )
      return { ok: true }
    },
    validateBackup: (raw: string) => backup(raw),
    importBackupJson: (raw: string) => backup(raw, true),
    resetToSeed: () => (admin() ? save(seedDataV2()) : denied()),
  }
}
