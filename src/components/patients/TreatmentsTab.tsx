import { FilePlus2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { FDI_PERMANENT_TEETH } from '../../types/dental'
import type { TreatmentItem, TreatmentPlan } from '../../types/dental'
import { isApprovedPlan } from '../../utils/clinic'
import { calculatePlanTotals, formatBRL, formatDateBR, generateId } from '../../utils/format'
import { DentistOptions, DialogActions, Field, PatientDialog, Report, formText } from './patientUI'
import type { ClinicalTabProps, PatientStore } from './patientUI'

const planStatuses: Record<TreatmentPlan['status'], string> = {
  orcamento: 'Orçamento', aprovado: 'Aprovado', em_andamento: 'Em andamento',
  concluido: 'Concluído', cancelado: 'Cancelado',
}
const itemStatuses: Record<TreatmentItem['status'], string> = {
  planejado: 'Planejado', em_andamento: 'Em andamento', concluido: 'Concluído',
}

type DraftItem = Omit<TreatmentItem, 'price'> & { price: string }

function PlanForm({ plan, patientId, store, onClose, onSaved }: {
  plan: TreatmentPlan | undefined; patientId: string; store: PatientStore; onClose: () => void; onSaved: () => void
}) {
  const [items, setItems] = useState<DraftItem[]>(() => plan?.items.map((item) => ({ ...item, price: String(item.price) })) ?? [])
  const [discount, setDiscount] = useState(String(plan?.discountPercent ?? 0))
  const [installments, setInstallments] = useState(String(plan?.installments ?? 1))
  const [error, setError] = useState('')
  const procedures = store.state.procedures
  const concreteItems = items.map((item) => ({ ...item, price: Number(item.price) }))
  const totals = calculatePlanTotals({
    id: '', patientId, title: '', createdAt: '', status: 'orcamento',
    discountPercent: Number(discount), installments: Number(installments), items: concreteItems,
  })

  function update(id: string, changes: Partial<DraftItem>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    if (!items.length) { setError('Adicione pelo menos um procedimento.'); return }
    const input = {
      title: formText(fields, 'title'), notes: formText(fields, 'notes'),
      discountPercent: Number(discount), installments: Number(installments), items: concreteItems,
    }
    const result = plan ? store.updateTreatmentPlan(plan.id, input) : store.createTreatmentPlan({ ...input, patientId })
    if (result.ok) onSaved()
    else setError(result.error)
  }

  return <PatientDialog title={plan ? 'Editar orçamento' : 'Novo orçamento'} wide onClose={onClose}>
    <form onSubmit={submit}>
      <Report error={error} />
      <div className="form-grid">
        <Field label="Título do orçamento" wide><input name="title" defaultValue={plan?.title} required /></Field>
        <Field label="Desconto (%)"><input type="number" min="0" max="100" step="0.01" className="numeric" value={discount}
          onChange={(event) => setDiscount(event.target.value)} required /></Field>
        <Field label="Número de parcelas"><input type="number" min="1" className="numeric" value={installments}
          onChange={(event) => setInstallments(event.target.value)} required /></Field>
        <Field label="Observações" wide><textarea name="notes" rows={2} defaultValue={plan?.notes} /></Field>
      </div>
      <div className="plan-editor">
        <div className="section-head"><h3>Procedimentos</h3>
          <button className="button secondary" type="button" onClick={() => setItems((current) => [...current, {
            id: generateId('item'), procedureId: '', procedureName: '', dentistId: '', price: '', status: 'planejado',
          }])}><Plus size={15} /> Adicionar procedimento</button></div>
        {items.map((item, index) => <div className="clinical-subpanel" key={item.id}>
          <div className="section-head"><strong>Procedimento <span className="numeric">{index + 1}</span></strong>
            <button type="button" className="icon-button" aria-label={'Remover procedimento ' + (index + 1)}
              onClick={() => setItems((current) => current.filter(({ id }) => id !== item.id))}><Trash2 size={16} /></button></div>
          <div className="form-grid">
            <Field label="Procedimento"><select value={item.procedureId} required onChange={(event) => {
              const procedure = procedures.find(({ id }) => id === event.target.value)
              if (procedure) update(item.id, { procedureId: procedure.id, procedureName: procedure.name, price: String(procedure.defaultPrice) })
            }}><option value="" disabled>Selecione do catálogo</option>
              {procedures.map((procedure) => <option key={procedure.id} value={procedure.id}>{procedure.name}</option>)}</select></Field>
            <Field label="Dentista"><select value={item.dentistId} required onChange={(event) => update(item.id, { dentistId: event.target.value })}>
              <DentistOptions dentists={store.state.dentists} /></select></Field>
            <Field label="Dente (opcional)"><select value={item.toothNumber ?? ''} className="numeric" onChange={(event) => {
              const value = event.target.value
              setItems((current) => current.map((entry) => {
                if (entry.id !== item.id) return entry
                const next = { ...entry }
                delete next.faces
                if (value) next.toothNumber = Number(value)
                else delete next.toothNumber
                return next
              }))
            }}><option value="">Sem dente específico</option>
              {FDI_PERMANENT_TEETH.map((tooth) => <option key={tooth}>{tooth}</option>)}</select></Field>
            <Field label="Preço (R$)"><input value={item.price} type="number" min="0" step="0.01" className="numeric" required
              onChange={(event) => update(item.id, { price: event.target.value })} /></Field>
          </div>
        </div>)}
      </div>
      <div className="plan-estimate"><span>Total estimado</span><strong className="numeric">{formatBRL(totals.netTotal)}</strong></div>
      <DialogActions onClose={onClose} label="Salvar orçamento" />
    </form>
  </PatientDialog>
}

export function TreatmentsTab({ patient, store, readOnly, onContract }: ClinicalTabProps & { onContract: (id: string) => void }) {
  const [editor, setEditor] = useState<{ plan?: TreatmentPlan }>()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const plans = store.state.treatmentPlans.filter(({ patientId }) => patientId === patient.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Orçamentos e planos</h2><p>Procedimentos, valores e andamento do tratamento.</p></div>
      {!readOnly && <button type="button" className="button primary" onClick={() => setEditor({})}><Plus size={17} /> Novo orçamento</button>}</div>
    <Report error={error} />
    {message && <p className="saved-message" role="status">{message}</p>}
    {!plans.length && <p className="empty-copy">Nenhum plano de tratamento cadastrado.</p>}
    <div className="clinical-flow plan-list">{plans.map((plan) => {
      const totals = calculatePlanTotals(plan)
      const completed = plan.items.filter(({ status }) => status === 'concluido').length
      return <article className="clinical-subpanel plan-card" key={plan.id}>
        <div className="section-head"><div><h3>{plan.title}</h3><p><time className="numeric" dateTime={plan.createdAt}>{formatDateBR(plan.createdAt)}</time>
          {' · '}<span className="patient-status">{planStatuses[plan.status]}</span></p></div>
          <strong className="plan-total numeric">{formatBRL(totals.netTotal)}</strong>
        </div>
        <div className="plan-summary numeric"><span>Subtotal {formatBRL(totals.subtotal)}</span><span>Desconto {formatBRL(totals.discountAmount)}</span>
          <span>{plan.installments} × {formatBRL(totals.installmentValue)} em média</span></div>
        <progress className="clinical-progress" aria-label="Procedimentos concluídos" max={plan.items.length || 1} value={completed} />
        <p className="clinical-stamp"><span className="numeric">{completed}/{plan.items.length}</span> procedimentos concluídos</p>
        {plan.notes && <p className="preserve-lines">{plan.notes}</p>}
        <div className="plan-items">{plan.items.map((item) => <div className="plan-item" key={item.id}>
          <div><strong>{item.procedureName}</strong><small>{store.state.dentists.find(({ id }) => id === item.dentistId)?.name}
            {item.toothNumber !== undefined && ' · Dente ' + item.toothNumber}</small></div>
          <span className="numeric">{formatBRL(item.price)}</span>
          {readOnly ? <span className="patient-status">{itemStatuses[item.status]}</span> : <select className="compact-field"
            value={item.status} aria-label={'Status de ' + item.procedureName} onChange={(event) => {
              const result = store.setTreatmentItemStatus(plan.id, item.id, event.target.value as TreatmentItem['status'])
              setError(result.ok ? '' : result.error)
            }}>
            {Object.entries(itemStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>}
        </div>)}</div>
        {!readOnly && <div className="clinical-actions">
          {plan.status === 'orcamento' && <>
            <button type="button" className="button secondary" onClick={() => setEditor({ plan })}><Pencil size={15} /> Editar orçamento</button>
            <button type="button" className="button primary" onClick={() => {
              if (!window.confirm('Aprovar este orçamento e gerar as parcelas no financeiro?')) return
              const result = store.approveTreatmentPlan(plan.id)
              setError(result.ok ? '' : result.error)
              setMessage(result.ok ? 'Orçamento aprovado. Parcelas lançadas no financeiro.' : '')
            }}>Aprovar orçamento</button>
          </>}
          {isApprovedPlan(plan.status) && <button type="button" className="button secondary" onClick={() => onContract(plan.id)}><FilePlus2 size={16} /> Gerar contrato</button>}
        </div>}
      </article>
    })}</div>
    {editor && <PlanForm plan={editor.plan} patientId={patient.id} store={store} onClose={() => setEditor(undefined)}
      onSaved={() => { setEditor(undefined); setError('') }} />}
  </section>
}
