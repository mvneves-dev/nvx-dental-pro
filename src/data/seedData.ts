import type {
  Anamnesis, Appointment, DentalState, Dentist, FinancialTransaction, InventoryItem, Patient,
  ProcedureCatalogItem, ToothRecord, TreatmentItem, TreatmentPlan,
} from '../types/dental'
import { addCalendarMonths, localDateISO } from '../utils/format'
import { createOdontogram } from '../utils/odontogram'
import { demoRadiograph, demoSignature } from './demoImages'

export function createSeedData(today = new Date()): DentalState {
  function day(offset: number): string {
    const date = new Date(today)
    date.setDate(date.getDate() + offset)
    return localDateISO(date)
  }

  function anamnesis(answers: Partial<Omit<Anamnesis, 'updatedAt'>>, offset: number): Anamnesis {
    return {
      allergies: 'Nenhuma relatada', medications: 'Nenhuma relatada',
      chronicConditions: 'Nenhuma relatada', bleedingIssues: false, pregnant: false,
      smoker: false, bloodPressure: '118/76 mmHg', observations: '', ...answers,
      updatedAt: day(offset),
    }
  }

  const general = 'dentista-helena'
  const endodontist = 'dentista-rafael'
  const orthodontist = 'dentista-camila'
  const dentists: Dentist[] = [
    { id: general, name: 'Helena Monteiro', cro: 'CRO-DF 12847', specialty: 'Clínica Geral', color: '#0F766E', phone: '(61) 90000-0101', email: 'helena@example.com', commissionPercent: 35 },
    { id: endodontist, name: 'Rafael Nogueira', cro: 'CRO-DF 14326', specialty: 'Endodontia', color: '#1D4ED8', phone: '(61) 90000-0102', email: 'rafael@example.com', commissionPercent: 40 },
    { id: orthodontist, name: 'Camila Tavares', cro: 'CRO-DF 15633', specialty: 'Ortodontia', color: '#7E22CE', phone: '(61) 90000-0103', email: 'camila@example.com', commissionPercent: 30 },
  ]

  const procedures: ProcedureCatalogItem[] = [
    { id: 'avaliacao', code: 'PRE-01', name: 'Avaliação Clínica', category: 'Preventivo', defaultPrice: 150, durationMinutes: 30 },
    { id: 'profilaxia', code: 'PRE-02', name: 'Profilaxia + Raspagem', category: 'Preventivo', defaultPrice: 320, durationMinutes: 60 },
    { id: 'fluor', code: 'PRE-03', name: 'Aplicação Tópica de Flúor', category: 'Preventivo', defaultPrice: 100, durationMinutes: 20 },
    { id: 'resina', code: 'RES-01', name: 'Restauração em Resina', category: 'Restaurador', defaultPrice: 380, durationMinutes: 50 },
    { id: 'selante', code: 'PRE-04', name: 'Selante de Fóssulas e Fissuras', category: 'Preventivo', defaultPrice: 140, durationMinutes: 25 },
    { id: 'canal', code: 'END-01', name: 'Tratamento Endodôntico', category: 'Endodontia', defaultPrice: 1450, durationMinutes: 90 },
    { id: 'retratamento', code: 'END-02', name: 'Retratamento Endodôntico', category: 'Endodontia', defaultPrice: 1900, durationMinutes: 120 },
    { id: 'siso', code: 'CIR-01', name: 'Exodontia de Siso', category: 'Cirurgia', defaultPrice: 780, durationMinutes: 75 },
    { id: 'implante', code: 'CIR-02', name: 'Implante Osseointegrado', category: 'Cirurgia', defaultPrice: 3100, durationMinutes: 90 },
    { id: 'coroa', code: 'PRO-01', name: 'Coroa em Porcelana', category: 'Prótese', defaultPrice: 2200, durationMinutes: 60 },
    { id: 'placa', code: 'PRO-02', name: 'Placa Oclusal para Bruxismo', category: 'Prótese', defaultPrice: 950, durationMinutes: 40 },
    { id: 'clareamento', code: 'EST-01', name: 'Clareamento a Laser', category: 'Estética', defaultPrice: 1100, durationMinutes: 75 },
    { id: 'aparelho', code: 'ORT-01', name: 'Aparelho Autoligado', category: 'Ortodontia', defaultPrice: 2400, durationMinutes: 90 },
    { id: 'manutencao', code: 'ORT-02', name: 'Manutenção Ortodôntica', category: 'Ortodontia', defaultPrice: 220, durationMinutes: 30 },
  ]

  const ana = 'paciente-ana'
  const bruno = 'paciente-bruno'
  const carolina = 'paciente-carolina'
  const diego = 'paciente-diego'
  const elisa = 'paciente-elisa'
  const felipe = 'paciente-felipe'

  function patient(
    registration: Omit<Patient, 'odontogram' | 'createdAt' | 'clinicalNotes' | 'hofRecords' | 'attachments'> &
      Partial<Pick<Patient, 'hofRecords' | 'attachments'>>,
    markings: ToothRecord[],
    note: Omit<Patient['clinicalNotes'][number], 'id' | 'dateISO'>,
    visitOffset: number,
  ): Patient {
    return {
      hofRecords: [], attachments: [],
      ...registration,
      createdAt: day(-120),
      odontogram: createOdontogram(markings),
      clinicalNotes: [{ ...note, id: `evolucao-${registration.id}`, dateISO: day(visitOffset) }],
    }
  }

  const patients = [
    patient(
      { id: ana, name: 'Ana Luísa Ferreira', cpf: '900.000.001-19', birthDate: '1990-04-16', phone: '(61) 90000-0201', email: 'ana.ferreira@example.com', address: 'SQN 216, Asa Norte, Brasília/DF', insurance: 'Uniodonto', status: 'ativo',
        leadSource: 'Instagram', returnDueDate: day(-4),
        attachments: [{ id: 'img-01', title: 'Radiografia periapical 16 — imagem sintética', category: 'radiografia', dateISO: day(-19), dataUrl: demoRadiograph }],
        anamnesis: anamnesis({ allergies: 'Dipirona', observations: 'Relata sensibilidade a bebidas geladas.' }, -19) },
      [{ number: 16, faces: { oclusal: 'carie', distal: 'carie' } }, { number: 25, faces: { mesial: 'restauracao' } }],
      { dentistId: general, title: 'Avaliação inicial', description: 'Lesão de cárie registrada no 16 e restauração antiga íntegra no 25.', teeth: [16, 25] }, -19,
    ),
    patient(
      { id: bruno, name: 'Bruno Almeida Costa', cpf: '900.000.002-08', birthDate: '1979-11-23', phone: '(61) 90000-0202', email: 'bruno.costa@example.com', address: 'SQS 308, Asa Sul, Brasília/DF', status: 'em_tratamento',
        leadSource: 'Google', returnDueDate: day(3),
        anamnesis: anamnesis({ medications: 'Losartana', chronicConditions: 'Hipertensão arterial', bloodPressure: '128/82 mmHg', observations: 'Relata apertamento noturno.' }, -32) },
      [{ number: 26, wholeCondition: 'canal', faces: { oclusal: 'restauracao' } }, { number: 36, faces: { mesial: 'carie' } }],
      { dentistId: endodontist, title: 'Controle endodôntico', description: 'Tratamento anterior do 26 registrado. Avaliação de dor à mastigação no 36.', teeth: [26, 36] }, -32,
    ),
    patient(
      { id: carolina, name: 'Carolina Ribeiro Dias', cpf: '900.000.003-80', birthDate: '2002-02-07', phone: '(61) 90000-0203', email: 'carolina.dias@example.com', address: 'Rua 22 Norte, Águas Claras/DF', insurance: 'OdontoPrev', status: 'em_tratamento',
        leadSource: 'Indicação', referredByPatientId: ana,
        ortho: { active: true, type: 'fixo', lastMaintenance: day(-24), nextMaintenance: day(6), notes: 'Acompanhamento do aparelho autoligado.' },
        anamnesis: anamnesis({ allergies: 'Látex', observations: 'Usar materiais sem látex durante o atendimento.' }, -24) },
      [{ number: 14, faces: { distal: 'restauracao' } }, { number: 34, faces: { vestibular: 'restauracao' } }],
      { dentistId: orthodontist, title: 'Instalação do aparelho', description: 'Aparelho autoligado instalado. Registradas orientações de higiene e retorno.' }, -24,
    ),
    patient(
      { id: diego, name: 'Diego Martins Rocha', cpf: '900.000.004-61', birthDate: '1985-08-30', phone: '(61) 90000-0204', email: 'diego.rocha@example.com', address: 'QE 28, Guará II/DF', status: 'ativo',
        leadSource: 'WhatsApp',
        hofRecords: [
          { id: 'hof-01', zone: 'Mento', x: 51, y: 77, product: 'Ácido hialurônico (registro demonstrativo)', units: 'Conforme ficha clínica', dateISO: day(-62), dentistId: general },
          { id: 'hof-02', zone: 'Terço médio esquerdo', x: 30, y: 49, product: 'Ácido hialurônico (registro demonstrativo)', units: 'Conforme ficha clínica', dateISO: day(-62), dentistId: general },
        ],
        anamnesis: anamnesis({ smoker: true, observations: 'Relata fumar cerca de cinco cigarros ao dia.', bloodPressure: '124/80 mmHg' }, -35) },
      [{ number: 46, wholeCondition: 'implante', faces: {}, notes: 'Implante com prótese instalada.' }, { number: 47, wholeCondition: 'coroa', faces: {} }, { number: 48, wholeCondition: 'ausente', faces: {} }],
      { dentistId: general, title: 'Controle pós-operatório', description: 'Cicatrização da região do 48 registrada em retorno.', teeth: [48] }, -18,
    ),
    patient(
      { id: elisa, name: 'Elisa Barbosa Lima', cpf: '900.000.005-42', birthDate: '1996-' + day(4).slice(5), phone: '(61) 90000-0205', email: 'elisa.lima@example.com', address: 'QMSW 5, Sudoeste, Brasília/DF', status: 'ativo',
        leadSource: 'Indicação', referredByPatientId: bruno, returnDueDate: day(0),
        ortho: { active: true, type: 'alinhador', currentAligner: 4, totalAligners: 14, lastMaintenance: day(-12), nextMaintenance: day(10) },
        anamnesis: anamnesis({ pregnant: true, medications: 'Suplementação pré-natal referida', observations: 'Segundo trimestre informado na consulta.', bloodPressure: '110/70 mmHg' }, -12) },
      [{ number: 11, faces: { lingual: 'restauracao' } }, { number: 37, faces: { oclusal: 'carie' } }],
      { dentistId: general, title: 'Acompanhamento preventivo', description: 'Registrados sangramento gengival durante escovação e lesão no 37.', teeth: [37] }, -12,
    ),
    patient(
      { id: felipe, name: 'Felipe Santos Moura', cpf: '900.000.006-23', birthDate: '1968-12-02', phone: '(61) 90000-0206', email: 'felipe.moura@example.com', address: 'QNL 14, Taguatinga/DF', status: 'inativo',
        leadSource: 'Passante',
        hofRecords: [{ id: 'hof-03', zone: 'Terço médio direito', x: 70, y: 48, product: 'Ácido hialurônico (registro demonstrativo)', units: 'Conforme ficha clínica', dateISO: day(-88), dentistId: general }],
        anamnesis: anamnesis({ medications: 'Metformina', chronicConditions: 'Diabetes tipo 2', bloodPressure: '126/78 mmHg', observations: 'Exames recentes informados na última consulta.' }, -68) },
      [{ number: 24, wholeCondition: 'coroa', faces: {} }, { number: 35, wholeCondition: 'ausente', faces: {} }, { number: 44, faces: { mesial: 'restauracao', distal: 'restauracao' } }],
      { dentistId: general, title: 'Revisão protética', description: 'Coroa do 24 estável à avaliação. Ausência do 35 registrada.', teeth: [24, 35] }, -68,
    ),
  ]

  function item(
    id: string,
    procedureId: string,
    dentistId: string,
    details: Partial<Pick<TreatmentItem, 'toothNumber' | 'faces' | 'status'>> = {},
  ): TreatmentItem {
    const procedure = procedures.find((entry) => entry.id === procedureId)
    if (!procedure) throw new Error(`Procedimento inicial desconhecido: ${procedureId}`)
    return { id, procedureId, dentistId, procedureName: procedure.name, price: procedure.defaultPrice, status: 'planejado', ...details }
  }

  const treatmentPlans: TreatmentPlan[] = [
    { id: 'plano-ana', patientId: ana, title: 'Adequação do meio bucal', createdAt: day(-19), status: 'orcamento', discountPercent: 5, installments: 2,
      items: [item('item-01', 'profilaxia', general), item('item-02', 'resina', general, { toothNumber: 16, faces: ['oclusal', 'distal'] })], notes: 'Orçamento apresentado na avaliação.' },
    { id: 'plano-bruno', patientId: bruno, title: 'Endodontia e restauração do 36', createdAt: day(-32), status: 'aprovado', discountPercent: 0, installments: 3,
      items: [item('item-03', 'canal', endodontist, { toothNumber: 36 }), item('item-04', 'resina', general, { toothNumber: 36, faces: ['mesial'] })] },
    { id: 'plano-carolina', patientId: carolina, title: 'Instalação e primeira manutenção ortodôntica', createdAt: day(-30), status: 'em_andamento', discountPercent: 0, installments: 2,
      items: [item('item-05', 'aparelho', orthodontist, { status: 'concluido' }), item('item-06', 'manutencao', orthodontist)] },
    { id: 'plano-diego', patientId: diego, title: 'Exodontia do terceiro molar inferior direito', createdAt: day(-35), status: 'concluido', discountPercent: 0, installments: 1,
      items: [item('item-07', 'siso', general, { toothNumber: 48, status: 'concluido' })] },
  ]

  const monday = -((today.getDay() + 6) % 7)
  function appointment(
    id: number, patientId: string, dentistId: string, weekday: number, startTime: string,
    durationMinutes: number, type: Appointment['type'], status: Appointment['status'], notes: string,
  ): Appointment {
    const chair = dentistId === general ? 'Cadeira 1' : dentistId === endodontist ? 'Cadeira 2' : 'Cadeira 3'
    return { id: `agenda-${id}`, patientId, dentistId, chair, date: day(monday + weekday), startTime, durationMinutes, type, status, notes }
  }

  const appointments = [
    appointment(1, ana, general, 0, '08:30', 50, 'procedimento', 'confirmado', 'Restauração do 16.'),
    appointment(2, carolina, orthodontist, 0, '14:00', 30, 'retorno', 'confirmado', 'Primeira manutenção ortodôntica.'),
    appointment(3, bruno, endodontist, 1, '09:00', 90, 'procedimento', 'agendado', 'Primeira sessão do 36.'),
    appointment(4, elisa, general, 1, '15:30', 40, 'retorno', 'agendado', 'Revisão de higiene e sangramento gengival.'),
    appointment(5, diego, general, 2, '10:00', 30, 'retorno', 'confirmado', 'Controle do implante na região do 46.'),
    appointment(6, felipe, general, 2, '11:00', 30, 'avaliacao', 'cancelado', 'Paciente solicitou contato em outro mês.'),
    appointment(7, bruno, endodontist, 3, '14:00', 30, 'retorno', 'agendado', 'Reavaliação de sintomas após primeira sessão.'),
    appointment(8, ana, general, 3, '16:00', 60, 'procedimento', 'agendado', 'Profilaxia e raspagem.'),
    appointment(9, elisa, general, 4, '09:30', 50, 'procedimento', 'confirmado', 'Restauração do 37.'),
    appointment(10, carolina, orthodontist, 5, '10:00', 20, 'urgencia', 'agendado', 'Paciente refere desconforto no fio distal.'),
    appointment(11, ana, general, -monday, '08:00', 25, 'avaliacao', 'concluido', 'Revisão do plano de tratamento.'),
    appointment(12, carolina, orthodontist, -monday, '13:00', 30, 'retorno', 'confirmado', 'Acompanhamento ortodôntico.'),
    appointment(13, bruno, endodontist, -monday, '16:30', 45, 'procedimento', 'agendado', 'Revisão endodôntica.'),
  ]

  const transactions: FinancialTransaction[] = [
    { id: 'fin-01', type: 'receita', category: 'Tratamento odontológico', description: 'Endodontia e restauração do 36 — parcela 1/3', amount: 610, dueDate: day(-2), paidAt: day(-3), status: 'pago', paymentMethod: 'pix', patientId: bruno, treatmentPlanId: 'plano-bruno' },
    { id: 'fin-02', type: 'receita', category: 'Tratamento odontológico', description: 'Endodontia e restauração do 36 — parcela 2/3', amount: 610, dueDate: addCalendarMonths(new Date(`${day(-2)}T12:00:00`), 1), status: 'pendente', paymentMethod: 'pix', patientId: bruno, treatmentPlanId: 'plano-bruno' },
    { id: 'fin-03', type: 'receita', category: 'Tratamento odontológico', description: 'Endodontia e restauração do 36 — parcela 3/3', amount: 610, dueDate: addCalendarMonths(new Date(`${day(-2)}T12:00:00`), 2), status: 'pendente', paymentMethod: 'pix', patientId: bruno, treatmentPlanId: 'plano-bruno' },
    { id: 'fin-04', type: 'receita', category: 'Ortodontia', description: 'Plano ortodôntico — parcela 1/2', amount: 1310, dueDate: day(-6), paidAt: day(-7), status: 'pago', paymentMethod: 'credito', patientId: carolina, treatmentPlanId: 'plano-carolina' },
    { id: 'fin-05', type: 'receita', category: 'Ortodontia', description: 'Plano ortodôntico — parcela 2/2', amount: 1310, dueDate: addCalendarMonths(new Date(`${day(-6)}T12:00:00`), 1), status: 'pendente', paymentMethod: 'credito', patientId: carolina, treatmentPlanId: 'plano-carolina' },
    { id: 'fin-06', type: 'receita', category: 'Cirurgia', description: 'Exodontia do 48', amount: 780, dueDate: day(-25), paidAt: day(-25), status: 'pago', paymentMethod: 'debito', patientId: diego, treatmentPlanId: 'plano-diego' },
    { id: 'fin-07', type: 'receita', category: 'Avaliação', description: 'Consulta preventiva e registro de anamnese', amount: 150, dueDate: day(-12), paidAt: day(-12), status: 'pago', paymentMethod: 'dinheiro', patientId: elisa },
    { id: 'fin-08', type: 'despesa', category: 'Ocupação', description: 'Aluguel do consultório', amount: 4200, dueDate: day(-8), paidAt: day(-8), status: 'pago', paymentMethod: 'boleto' },
    { id: 'fin-09', type: 'despesa', category: 'Laboratório', description: 'Laboratório de prótese — coroa de porcelana', amount: 780, dueDate: day(-4), status: 'atrasado', paymentMethod: 'pix' },
    { id: 'fin-10', type: 'despesa', category: 'Materiais', description: 'Luvas, sugadores e barreiras descartáveis', amount: 536.8, dueDate: day(-1), paidAt: day(-1), status: 'pago', paymentMethod: 'pix' },
    { id: 'fin-11', type: 'despesa', category: 'Serviços', description: 'Conta de energia elétrica', amount: 487.32, dueDate: day(5), status: 'pendente', paymentMethod: 'boleto' },
    { id: 'fin-12', type: 'despesa', category: 'Serviços', description: 'Internet do consultório', amount: 139.9, dueDate: day(8), status: 'pendente', paymentMethod: 'boleto' },
  ]
  const historicalMonths = [
    { income: 9200, expense: 5480 },
    { income: 11430, expense: 6320 },
    { income: 10680, expense: 5840 },
    { income: 13840, expense: 7220 },
    { income: 15270, expense: 7690 },
  ]
  const monthAnchor = new Date(today.getFullYear(), today.getMonth(), 16, 12)
  historicalMonths.forEach(({ income, expense }, index) => {
    const dueDate = addCalendarMonths(monthAnchor, index - historicalMonths.length)
    transactions.push(
      { id: 'fin-historico-receita-' + index, type: 'receita', category: 'Atendimentos', description: 'Consolidado mensal de atendimentos particulares', amount: income, dueDate, paidAt: dueDate, status: 'pago', paymentMethod: 'pix' },
      { id: 'fin-historico-despesa-' + index, type: 'despesa', category: 'Despesas operacionais', description: 'Consolidado mensal de custos operacionais', amount: expense, dueDate, paidAt: dueDate, status: 'pago', paymentMethod: 'boleto' },
    )
  })

  const inventory: InventoryItem[] = [
    { id: 'insumo-01', sku: 'DES-001', name: 'Luvas nitrílicas P', category: 'Descartáveis', unit: 'caixa', quantity: 2, minQuantity: 5, unitCost: 31.50, supplier: 'Dental Cerrado' },
    { id: 'insumo-02', sku: 'DES-002', name: 'Sugadores descartáveis', category: 'Descartáveis', unit: 'pacote', quantity: 16, minQuantity: 6, unitCost: 14.90 },
    { id: 'insumo-03', sku: 'ANE-001', name: 'Lidocaína odontológica', category: 'Anestésicos', unit: 'caixa', quantity: 5, minQuantity: 3, unitCost: 128, batch: 'LD-092', expiresAt: day(12) },
    { id: 'insumo-04', sku: 'ANE-002', name: 'Agulha gengival curta', category: 'Anestésicos', unit: 'caixa', quantity: 8, minQuantity: 4, unitCost: 46, expiresAt: day(240) },
    { id: 'insumo-05', sku: 'RES-001', name: 'Resina composta A2', category: 'Resinas', unit: 'seringa', quantity: 1, minQuantity: 3, unitCost: 92.40 },
    { id: 'insumo-06', sku: 'RES-002', name: 'Adesivo universal', category: 'Resinas', unit: 'frasco', quantity: 6, minQuantity: 2, unitCost: 122 },
    { id: 'insumo-07', sku: 'END-001', name: 'Cones de guta-percha', category: 'Endodontia', unit: 'caixa', quantity: 10, minQuantity: 4, unitCost: 41.90 },
    { id: 'insumo-08', sku: 'END-002', name: 'Limas endodônticas NiTi', category: 'Endodontia', unit: 'kit', quantity: 8, minQuantity: 3, unitCost: 178 },
    { id: 'insumo-09', sku: 'ORT-001', name: 'Arco ortodôntico NiTi', category: 'Ortodontia', unit: 'pacote', quantity: 15, minQuantity: 5, unitCost: 53 },
    { id: 'insumo-10', sku: 'EST-001', name: 'Envelope para esterilização', category: 'Esterilização', unit: 'caixa', quantity: 12, minQuantity: 4, unitCost: 59.90 },
  ]

  return {
    clinic: { name: 'NVX Odonto — Clínica Integrada', cnpj: '00.000.001/0001-00', address: 'SHLS 716, Asa Sul, Brasília/DF', phone: '(61) 3000-0100', email: 'contato@nvxodonto.example', monthlySalesGoal: 18000 },
    dentists, patients, procedures, treatmentPlans, appointments, transactions,
    activeRole: 'admin',
    scheduleBlocks: [
      { id: 'bloco-01', dentistId: general, date: day(0), startTime: '12:00', endTime: '13:00', reason: 'Intervalo de almoço' },
      { id: 'bloco-02', chair: 'Cadeira 2', date: day(monday + 4), startTime: '14:00', endTime: '15:00', reason: 'Manutenção preventiva' },
    ],
    waitlist: [
      { id: 'espera-01', patientId: elisa, dentistId: general, preferredPeriod: 'manha', notes: 'Disponível em caso de desistência.', createdAt: day(-2) },
      { id: 'espera-02', patientId: diego, preferredPeriod: 'tarde', notes: 'Prefere a partir das 15h.', createdAt: day(-1) },
      { id: 'espera-03', patientId: ana, dentistId: general, preferredPeriod: 'qualquer', notes: 'Aceita antecipação da restauração.', createdAt: day(0) },
    ],
    crmLeads: [
      { id: 'lead-01', name: 'Mariana Prado', phone: '(61) 90000-0301', interest: 'Clareamento', estimatedValue: 1100, stage: 'novo_lead', source: 'Instagram', createdAt: day(-1), lastContactAt: day(-1) },
      { id: 'lead-02', name: 'Gabriel Morais', phone: '(61) 90000-0302', interest: 'Implante', estimatedValue: 5300, stage: 'avaliacao_agendada', dentistId: general, source: 'Google', createdAt: day(-4), lastContactAt: day(-1) },
      { id: 'lead-03', patientId: ana, name: 'Ana Luísa Ferreira', phone: '(61) 90000-0201', interest: 'Adequação do meio bucal', estimatedValue: 665, stage: 'orcamento_enviado', dentistId: general, source: 'Instagram', createdAt: day(-19), lastContactAt: day(-3) },
      { id: 'lead-04', name: 'Sofia Teixeira', phone: '(61) 90000-0304', interest: 'Alinhadores', estimatedValue: 6400, stage: 'negociacao', dentistId: orthodontist, source: 'Indicação', createdAt: day(-9), lastContactAt: day(-2) },
      { id: 'lead-05', patientId: bruno, name: 'Bruno Almeida Costa', phone: '(61) 90000-0202', interest: 'Endodontia e restauração', estimatedValue: 1830, stage: 'aprovado', dentistId: endodontist, source: 'Google', createdAt: day(-35), lastContactAt: day(-30) },
      { id: 'lead-06', name: 'Henrique Alves', phone: '(61) 90000-0306', interest: 'Placa oclusal', estimatedValue: 950, stage: 'perdido', source: 'WhatsApp', createdAt: day(-24), lastContactAt: day(-12), notes: 'Informou que adiaria o tratamento.' },
    ],
    inventory,
    inventoryMovements: [
      { id: 'mov-01', itemId: 'insumo-01', type: 'entrada', quantity: 10, dateISO: day(-15), reason: 'Reposição quinzenal' },
      { id: 'mov-02', itemId: 'insumo-01', type: 'saida', quantity: 8, dateISO: day(-2), reason: 'Consumo da clínica' },
    ],
    documents: [
      { id: 'doc-01', patientId: diego, dentistId: general, type: 'receita', createdAt: day(-25), content: 'Modelo fictício de receita pós-operatória para exodontia do 48. Campos de medicamento, dose, via e duração reservados ao profissional responsável. Sem validade para dispensação.' },
      { id: 'doc-02', patientId: diego, dentistId: general, type: 'atestado', createdAt: day(-25), content: 'Modelo fictício de atestado odontológico de Diego Martins Rocha, atendido nesta clínica. Afastamento das atividades pelo período de um dia a partir do atendimento.', daysOff: 1 },
      { id: 'doc-03', patientId: carolina, dentistId: orthodontist, type: 'contrato', createdAt: day(-24), content: 'Contrato demonstrativo de acompanhamento ortodôntico, com instalação e primeira manutenção previstas no plano aprovado.', signatureDataUrl: demoSignature, signedAt: day(-24) },
      { id: 'doc-04', patientId: elisa, dentistId: orthodontist, type: 'termo_consentimento', createdAt: day(-12), content: 'Modelo de termo de consentimento para acompanhamento com alinhadores, aguardando assinatura.', signatureDataUrl: null },
    ],
  }
}

export const seedData = createSeedData()
