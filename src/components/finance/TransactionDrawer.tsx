import type { FinancialTransactionV2 as Entry } from '../../types/dentalFoundation'
import { generateId } from '../../utils/dentalEngine'
import { keys } from '../agenda/config'
import { methods } from '../patients/record/TreatmentPlanDrawer'
import { Editor, Links, Options, type View, type ReadField } from '../ui/Operations'
export const kinds = { receita: 'Receita', despesa: 'Despesa' }
export const states = { pendente: 'Pendente', pago: 'Pago', atrasado: 'Atrasado' }
export function TransactionDrawer({ g, row, close }: View & { row: Entry | null; close: () => void }) {
  function save(f: ReadField) {
    const description = f('description'),
      category = f('category'),
      dueDate = f('dueDate'),
      amount = Number(f('amount')),
      paid = f('status') === 'pago'
    const method = keys(methods).find((k) => k === f('method'))
    if (!description || !category || !(amount > 0)) return 'Informe descrição, categoria e valor positivo.'
    if (paid && !method) return 'Selecione a forma de pagamento para dar baixa.'
    const entry: Omit<Entry, 'id'> = {
      code: row?.code ?? 'FIN-' + generateId('').slice(1, 9).toUpperCase(),
      kind: g.admin && !row?.treatmentPlanId && f('kind') === 'despesa' ? 'despesa' : 'receita',
      description,
      category,
      dueDate,
      amount,
      status: paid ? 'pago' : dueDate < g.today ? 'atrasado' : 'pendente',
      ...(paid ? { paidAt: row?.paidAt ?? new Date().toISOString() } : {}),
      ...(method ? { paymentMethod: method } : {}),
      ...(f('dentistId') ? { dentistId: f('dentistId') } : {}),
      ...(row?.treatmentPlanId
        ? { treatmentPlanId: row.treatmentPlanId, patientId: row.patientId! }
        : f('patientId')
          ? { patientId: f('patientId') }
          : {}),
    }
    return row ? g.store.replaceTransaction(row.id, entry) : g.store.createTransaction(entry)
  }
  return (
    <Editor
      g={g}
      title={row ? 'Editar lançamento · ' + row.code : 'Novo lançamento'}
      close={close}
      save={save}
    >
      <div className="fields">
        <label>
          Tipo
          <select name="kind" disabled={!g.admin || !!row?.treatmentPlanId} defaultValue={row?.kind}>
            <Options labels={g.admin ? kinds : { receita: 'Receita' }} />
          </select>
        </label>
        <label>
          Categoria
          <input required name="category" defaultValue={row?.category} />
        </label>
      </div>
      <label>
        Descrição
        <input required name="description" defaultValue={row?.description} />
      </label>
      <Links g={g} patient={row?.patientId} dentist={row?.dentistId} locked={!!row?.treatmentPlanId} />
      <div className="fields">
        <label>
          Vencimento
          <input required type="date" name="dueDate" defaultValue={row?.dueDate ?? g.today} />
        </label>
        <label>
          Valor (R$)
          <input required name="amount" type="number" min="0.01" step="0.01" defaultValue={row?.amount} />
        </label>
      </div>
      <div className="fields">
        <label>
          Status
          <select name="status" defaultValue={row?.status === 'pago' ? 'pago' : 'pendente'}>
            <option value="pendente">Em aberto</option>
            <option value="pago">Pago</option>
          </select>
        </label>
        <label>
          Forma de pagamento
          <select name="method" defaultValue={row?.paymentMethod}>
            <option value="">A definir</option>
            <Options labels={methods} />
          </select>
        </label>
      </div>
      <small>O vencimento determina o atraso dos lançamentos em aberto.</small>
    </Editor>
  )
}
