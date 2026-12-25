import type {
  DentalStateV2,
  AppointmentV2,
  ProcedureCategoryV2,
  PatientV2,
  ScheduleBlockV2,
} from '../types/dentalFoundation'
import { atNoon, shiftDay } from '../utils/dentalEngine'
import { localDateISO } from '../utils/format'

const team = [
  ['Dr. Ricardo Tavares', 'Implantodontia', '08:00', '18:00', '#536ea6', 42, '13782', 'ricardo'],
  ['Dra. Luísa Prado', 'Ortodontia', '08:30', '19:00', '#8265a8', 35, '14891', 'luisa'],
  ['Dr. Felipe Moura', 'Endodontia', '09:00', '18:00', '#2e817b', 45, '10845', 'felipe'],
  ['Dra. Helena Dias', 'Clínica Geral & Estética', '07:30', '17:30', '#ae704c', 38, '16354', 'helena'],
] as const
const services: [string, ProcedureCategoryV2, number, number, number][] = [
  ['Profilaxia', 'Prevenção', 45, 230, 0],
  ['Aplicação de flúor', 'Prevenção', 30, 110, 0],
  ['Restauração em resina', 'Dentística', 45, 360, 0],
  ['Reconstrução coronária', 'Dentística', 60, 580, 0],
  ['Tratamento de canal', 'Endodontia', 90, 1450, 0],
  ['Avaliação endodôntica', 'Endodontia', 30, 220, 0],
  ['Manutenção ortodôntica', 'Ortodontia', 30, 210, 0],
  ['Instalação de aparelho', 'Ortodontia', 60, 1250, 230],
  ['Implante unitário', 'Implantodontia', 90, 3450, 540],
  ['Avaliação de implante', 'Implantodontia', 45, 260, 0],
  ['Coroa de zircônia', 'Prótese', 60, 2150, 650],
  ['Prótese parcial removível', 'Prótese', 60, 1980, 720],
  ['Exodontia simples', 'Cirurgia', 45, 470, 0],
  ['Clareamento em consultório', 'Estética', 60, 850, 0],
]
const names = [
  'Mariana Alves Ribeiro',
  'Bruno Nogueira Costa',
  'Patrícia Mendes Lima',
  'Gustavo Vieira Lopes',
  'Ana Clara Duarte',
  'Rafael Ferreira Ramos',
  'Beatriz Monteiro Luz',
  'Vinícius Martins Paiva',
  'Camila Rocha Batista',
  'Pedro Henrique Diniz',
  'Isabela Torres Nunes',
  'Eduardo Castro Melo',
  'Renata Borges Leal',
  'Thiago Freitas Gomes',
  'Larissa Soares Reis',
  'André Carvalho Pinto',
]
const alerts = [
  'Alergia a Penicilina',
  'Uso de Anticoagulante (Varfarina)',
  'Hipertensão Controlada',
  'Gestante — 2º Trimestre',
  'Diabetes Tipo 2',
  'Alergia a Látex',
]
const plans = ['Particular', 'Amil Dental', 'Bradesco Dental', 'SulAmérica Odonto']
const pad = (n: number) => String(n).padStart(3, '0')
function cpf(i: number) {
  const digits = String(217438651 + 37415281 * i)
    .split('')
    .map(Number)
  for (let k = 0; k < 2; k++) {
    const v = (digits.reduce((s, n, j) => s + n * (digits.length + 1 - j), 0) * 10) % 11
    digits.push(v % 10)
  }
  return digits.join('').replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

export function seedDataV2(now = new Date()): DentalStateV2 {
  const today = localDateISO(now),
    day = (n: number) => shiftDay(today, n),
    ago = (m: number) => new Date(now.getTime() - m * 60000).toISOString()
  const dentists: DentalStateV2['dentists'] = team.map(
    ([name, specialty, workStart, workEnd, color, commissionPercent, cro, email], i) => ({
      id: 'd' + i,
      name,
      specialty,
      workStart,
      workEnd,
      color,
      commissionPercent,
      cro: 'CRO-DF ' + cro,
      chairName: 'Consultório 0' + (i + 1),
      phone: '(61) 9984' + i + '-' + (7124 + i * 287),
      email: email + '@nvxodonto.com.br',
      slotDurationMinutes: i % 2 ? 30 : 15,
      active: true,
    }),
  )
  const catalog = services.map(
    ([name, category, defaultDurationMinutes, defaultPrice, defaultLabCost], i) => ({
      id: 'pr' + i,
      code: 'PRO-' + pad(i + 1),
      name,
      category,
      defaultDurationMinutes,
      defaultPrice,
      defaultLabCost,
      active: true,
    }),
  )
  const patients: PatientV2[] = names.map((name, i) => ({
    id: 'p' + i,
    code: 'PAC-' + pad(i + 1),
    name,
    cpf: cpf(i),
    birthDate: 1973 + ((i * 7) % 32) + '-' + String(1 + (i % 12)).padStart(2, '0') + '-' + (11 + i),
    phone: '(61) ' + (98132 + i * 93) + '-' + (1472 + i * 431),
    email:
      name
        .normalize('NFD')
        .replace(/[^a-zA-Z]/g, '')
        .toLowerCase() + '@example.com',
    insuranceName: plans[i % 4]!,
    preferredDentistId: 'd' + (i % 4),
    anamnesisAlerts: alerts[i]
      ? [{ id: 'al' + i, label: alerts[i], severity: [0, 1, 5].includes(i) ? 'critico' : 'atencao' }]
      : [],
    anamnesisNotes: '',
    lastVisitDate: day(-175 - i * 3),
    ...(i < 14 ? { nextRecallDate: day(i % 4 === 0 ? -i - 1 : i * 3) } : {}),
    active: true,
    createdAt: ago((270 + i * 9) * 1440),
  }))
  const appointments: AppointmentV2[] = []
  function visit(
    n: number,
    d: number,
    p: number,
    time: string,
    service: number,
    status: AppointmentV2['status'],
    timestamps: Partial<AppointmentV2> = {},
  ) {
    const item = catalog[service]!,
      seq = pad(appointments.length + 1)
    appointments.push({
      id: 'a' + seq,
      code: 'AGD-' + day(n).slice(0, 4) + '-' + seq,
      patientId: 'p' + p,
      dentistId: 'd' + d,
      chairName: dentists[d]!.chairName,
      date: day(n),
      startTime: time,
      durationMinutes: item.defaultDurationMinutes,
      type: d === 1 ? 'ortodontia' : item.name.startsWith('Avaliação') ? 'avaliacao' : 'procedimento',
      procedureSummary: item.name,
      status,
      whatsappConfirmed: !['agendado', 'faltou'].includes(status),
      ...timestamps,
    })
  }
  visit(0, 0, 8, '08:00', 9, 'finalizado', { arrivedAt: ago(149), startedAt: ago(141), finishedAt: ago(99) })
  visit(0, 3, 9, '07:30', 0, 'finalizado', { arrivedAt: ago(178), startedAt: ago(170), finishedAt: ago(124) })
  visit(0, 1, 11, '08:30', 6, 'faltou')
  visit(0, 0, 1, '09:00', 8, 'em_atendimento', { arrivedAt: ago(57), startedAt: ago(42) })
  visit(0, 2, 2, '09:00', 4, 'em_atendimento', { arrivedAt: ago(49), startedAt: ago(37) })
  visit(0, 1, 5, '10:00', 7, 'sala_espera', { arrivedAt: ago(28) })
  visit(0, 3, 3, '10:15', 0, 'sala_espera', { arrivedAt: ago(12) })
  visit(0, 0, 0, '11:00', 12, 'confirmado')
  visit(0, 2, 6, '11:00', 5, 'confirmado')
  visit(0, 1, 4, '13:30', 6, 'confirmado')
  visit(0, 3, 7, '14:00', 13, 'agendado')
  visit(0, 2, 10, '15:15', 4, 'agendado')
  for (let n = -29; n <= 10; n++) {
    if (!n || (n !== 1 && atNoon(day(n)).getDay() === 0)) continue
    for (let j = 0; j < (n < 0 ? 2 : 4); j++) {
      const d = (n + 32 + j) % 4,
        p = (n + 32 + 3 * j) % 16,
        time = ['09:00', '10:45', '13:30', '15:30'][j]!
      const service = [
        [9, 10],
        [6, 7],
        [4, 5],
        [2, 0],
      ][d]![Math.abs(n + j) % 2]!
      visit(
        n,
        d,
        p,
        time,
        service,
        n < 0 ? 'finalizado' : j % 2 ? 'confirmado' : 'agendado',
        n < 0
          ? {
              startedAt: new Date(day(n) + 'T' + time).toISOString(),
              finishedAt: new Date(
                Date.parse(day(n) + 'T' + time) + catalog[service]!.defaultDurationMinutes * 60000,
              ).toISOString(),
            }
          : {},
      )

      if (n < 0) patients[p]!.lastVisitDate = day(n)
    }
  }
  const blocks: ScheduleBlockV2[] = dentists.slice(0, 3).map((d) => ({
    id: 'b' + d.id,
    dentistId: d.id,
    date: today,
    startTime: '12:00',
    durationMinutes: 60,
    category: 'almoco',
    reason: 'Almoço',
  }))
  blocks.push(
    {
      id: 'b4',
      dentistId: 'd3',
      date: today,
      startTime: '11:30',
      durationMinutes: 60,
      category: 'reuniao',
      reason: 'Reunião clínica',
    },
    {
      id: 'b5',
      dentistId: 'd1',
      date: today,
      startTime: '16:00',
      durationMinutes: 90,
      category: 'manutencao',
      reason: 'Manutenção do equipo',
    },
  )
  const main = patients.slice(0, 6)
  const treatmentPlans: DentalStateV2['treatmentPlans'] = main.map((patient, i) => {
    const item = catalog[[12, 8, 4, 2, 6, 7][i]!]!
    return {
      id: 't' + i,
      code: 'PLN-' + pad(i + 1),
      patientId: patient.id,
      title: item.name,
      createdAt: ago((18 + i) * 1440),
      status: i < 3 ? 'concluido' : i < 4 ? 'aprovado' : 'rascunho',
      discount: 0,
      installmentsCount: 3,
      items: [
        {
          id: 'it' + i,
          procedureId: item.id,
          procedureName: item.name,
          dentistId: 'd' + [0, 0, 2, 3, 1, 1][i],
          price: item.defaultPrice,
          labCost: item.defaultLabCost,
          status: i < 3 ? 'concluido' : i < 4 ? 'aprovado' : 'orcado',
          ...(i < 3 ? { completedAt: ago(1440 * (i + 1)) } : {}),
        },
      ],
    }
  })
  const notes = [
    'Moldagem digital concluída.',
    'Retirada de sutura sem intercorrências.',
    'Radiografia periapical anexada.',
    'Polimento das faces vestibulares.',
    'Ajuste do arco superior.',
    'Instalação de bráquetes inferiores.',
    'Teste de vitalidade realizado.',
    'Registro de cor para clareamento.',
    'Prova da coroa com ajuste oclusal.',
    'Aplicação tópica de flúor.',
  ]
  return {
    clinic: {
      name: 'NVX Odonto',
      cnpj: '47.805.926/0001-35',
      croClinic: 'CRO-DF 02846',
      phone: '(61) 3346-8127',
      email: 'contato@nvxodonto.com.br',
      address: 'SHLS 716, Bloco A, sala 304 — Brasília/DF',
      defaultSlotMinutes: 30,
      recallMonthsDefault: 6,
    },
    activeRole: 'clinic_admin',
    activeDentistId: 'd0',
    dentists,
    catalog,
    patients,
    appointments,
    blocks,
    treatmentPlans,
    waitlist: [5, 9, 6, 2, 0].map((s, i) => ({
      id: 'w' + i,
      patientId: 'p' + (i + 11),
      dentistId: 'd' + [2, 0, 1, 3, 3][i],
      preferredPeriod: i === 0 ? 'qualquer' : i % 2 ? 'tarde' : 'manha',
      procedureSummary: catalog[s]!.name,
      priority: i < 2 ? 'urgente' : 'normal',
      createdAt: ago(55 + i * 132),
    })),
    odontograms: Object.fromEntries(
      main.map((p, i) => [
        p.id,
        Array.from({ length: 32 }, (_, j) => ({
          toothNumber: 10 * (1 + Math.floor(j / 8)) + 1 + (j % 8),
          wholeTooth: j === i + 4 ? 'coroa' : j === 22 ? 'canal' : 'saudavel',
          faces: j === 13 ? { O: 'restauracao' } : j === 28 ? { M: 'carie' } : {},
          updatedAt: ago(1440 * (i + 1)),
        })),
      ]),
    ),
    clinicalNotes: notes.map((description, i) => ({
      id: 'nc' + i,
      patientId: 'p' + i,
      dentistId: 'd' + [0, 0, 2, 3, 1, 1, 2, 3, 0, 3][i],
      date: day(-2 * i - 1),
      title: description.split(' ').slice(0, 3).join(' '),
      description,
    })),
    transactions: Array.from({ length: 24 }, (_, i) => {
      const expense = i % 6 === 5,
        paid = i >= 4 && i < 21,
        dueDate = day(i >= 21 ? i - 17 : -i - 2)
      return {
        id: 'tr' + i,
        code: 'FIN-' + pad(i + 1),
        kind: expense ? 'despesa' : 'receita',
        description: expense
          ? 'Laboratório · cerâmica'
          : i < 4
            ? treatmentPlans[i]!.title + ' · parcela 1/3'
            : 'Atendimento odontológico',
        category: expense ? 'Prótese' : 'Tratamentos',
        ...(!expense
          ? {
              patientId: 'p' + (i % 16),
              dentistId: i < 4 ? treatmentPlans[i]!.items[0]!.dentistId : 'd' + (i % 4),
            }
          : {}),
        ...(i < 4 ? { treatmentPlanId: 't' + i } : {}),
        dueDate,
        amount:
          i < 4
            ? Math.round((treatmentPlans[i]!.items[0]!.price * 100) / 3) / 100
            : expense
              ? 650
              : catalog[i % 14]!.defaultPrice,
        status: paid ? 'pago' : i < 4 ? 'atrasado' : 'pendente',
        ...(paid ? { paidAt: dueDate + 'T15:00:00.000Z', paymentMethod: 'pix' as const } : {}),
      }
    }),
    labOrders: (['enviado', 'em_prova', 'ajustes', 'recebido', 'instalado'] as const).map((status, i) => ({
      id: 'lab' + i,
      code: 'LAB-' + pad(i + 1),
      patientId: 'p' + (8 + i),
      dentistId: 'd0',
      labName: i % 2 ? 'Cerâmica Planalto' : 'Laboratório Asa Sul',
      workType: catalog[10 + (i % 2)]!.name,
      toothNumbers: String(21 + i),
      sentAt: day(-4 - i * 4),
      expectedReturnDate: day(7 - i * 4),
      cost: catalog[10 + (i % 2)]!.defaultLabCost,
      status,
    })),
  }
}
