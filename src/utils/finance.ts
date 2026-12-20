import type { DentalState, FinancialTransaction } from '../types/dental'
import { isApprovedPlan } from './clinic'
import { calculatePlanTotals, toCents } from './format'

export const paymentLabels: Record<FinancialTransaction['paymentMethod'], string> = {
  pix: 'Pix', credito: 'Cartão de crédito', debito: 'Cartão de débito', dinheiro: 'Dinheiro', boleto: 'Boleto',
}
export const transactionStatuses: Record<FinancialTransaction['status'], string> = {
  pago: 'Pago', pendente: 'Pendente', atrasado: 'Atrasado',
}

export function transactionStatus(transaction: FinancialTransaction, today: string): FinancialTransaction['status'] {
  if (transaction.status === 'pago') return 'pago'
  return transaction.dueDate < today ? 'atrasado' : 'pendente'
}

export function sumAmounts(rows: { amount: number }[]) {
  return rows.reduce((total, row) => total + toCents(row.amount), 0) / 100
}

export function commissionReport(state: DentalState, dentistId: string) {
  const dentist = state.dentists.find(({ id }) => id === dentistId)
  if (!dentist) return undefined
  const rows: {
    id: string; planId: string; patientId: string; procedure: string; planTitle: string; production: number; commission: number
  }[] = []
  const receipts: { transaction: FinancialTransaction; patientId: string; allocated: number }[] = []

  for (const plan of state.treatmentPlans) {
    if (!isApprovedPlan(plan.status)) continue
    const items = plan.items.filter((item) => item.dentistId === dentistId)
    if (!items.length) continue
    const { subtotal, netTotal } = calculatePlanTotals(plan)
    const gross = toCents(subtotal)
    let cursor = 0
    const segments = plan.items.map((item) => {
      const start = cursor
      cursor += toCents(item.price)
      return { item, start, end: cursor }
    }).filter(({ item }) => item.dentistId === dentistId)
    const allocated = (amount: number, start: number, end: number) =>
      gross ? Math.round(amount * end / gross) - Math.round(amount * start / gross) : 0
    for (const { item, start, end } of segments) {
      if (item.status === 'concluido') rows.push({
        id: item.id, planId: plan.id, patientId: plan.patientId, procedure: item.procedureName,
        planTitle: plan.title, production: allocated(toCents(netTotal), start, end) / 100, commission: 0,
      })
    }
    for (const transaction of state.transactions) {
      if (transaction.type !== 'receita' || transaction.status !== 'pago' || transaction.treatmentPlanId !== plan.id) continue
      const cents = segments.reduce((sum, { start, end }) => sum + allocated(toCents(transaction.amount), start, end), 0)
      if (cents) receipts.push({ transaction, patientId: plan.patientId, allocated: cents / 100 })
    }
  }

  let production = 0
  for (const row of rows) {
    const previous = Math.round(production * dentist.commissionPercent / 100)
    production += toCents(row.production)
    row.commission = (Math.round(production * dentist.commissionPercent / 100) - previous) / 100
  }
  return {
    dentistId, dentistName: dentist.name, percent: dentist.commissionPercent,
    production: production / 100, commission: Math.round(production * dentist.commissionPercent / 100) / 100,
    paidReceipts: receipts.reduce((sum, item) => sum + toCents(item.allocated), 0) / 100,
    rows, receipts,
  }
}
