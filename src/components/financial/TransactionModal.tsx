import { useState } from 'react'
import type { FinancialTransaction } from '../../types/dental'
import { paymentLabels } from '../../utils/finance'
import { DialogActions, Field, PatientDialog, Report, formText } from '../patients/patientUI'
import type { PatientStore } from '../patients/patientUI'

export function TransactionModal({ store, today, onClose, onSaved }: {
  store: PatientStore; today: string; onClose: () => void; onSaved: () => void
}) {
  const [paid, setPaid] = useState(false)
  const [error, setError] = useState('')
  return <PatientDialog title="Novo lançamento" onClose={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const patientId = formText(data, 'patient')
      const result = store.createTransaction({
        type: formText(data, 'type') as FinancialTransaction['type'], category: formText(data, 'category'),
        description: formText(data, 'description'), amount: Number(formText(data, 'amount')),
        dueDate: formText(data, 'due'), paymentMethod: formText(data, 'payment') as FinancialTransaction['paymentMethod'],
        ...(patientId && { patientId }), ...(paid && { status: 'pago' as const, paidAt: formText(data, 'paidAt') }),
      })
      if (result.ok) onSaved()
      else setError(result.error)
    }}>
      <Report error={error} />
      <div className="form-grid">
        <Field label="Tipo"><select name="type"><option value="receita">Receita</option><option value="despesa">Despesa</option></select></Field>
        <Field label="Categoria"><input name="category" required /></Field>
        <Field label="Descrição" wide><input name="description" required /></Field>
        <Field label="Valor (R$)"><input type="number" name="amount" className="numeric" step="0.01" min="0.01" required /></Field>
        <Field label="Vencimento"><input type="date" name="due" className="numeric" defaultValue={today} required /></Field>
        <Field label="Forma de pagamento"><select name="payment">
          {Object.entries(paymentLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></Field>
        <Field label="Paciente (opcional)"><select name="patient"><option value="">Sem vínculo</option>
          {store.state.patients.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}</select></Field>
        <label className="check-pill"><input type="checkbox" checked={paid} onChange={(event) => setPaid(event.target.checked)} /> Já foi pago</label>
        {paid && <Field label="Data do pagamento"><input name="paidAt" type="date" max={today} className="numeric" defaultValue={today} required /></Field>}
      </div>
      <DialogActions onClose={onClose} label="Salvar lançamento" />
    </form>
  </PatientDialog>
}
