import { useState } from 'react'
import { LEAD_SOURCES } from '../../types/dental'
import type { CrmLead } from '../../types/dental'
import { DialogActions, Field, PatientDialog, Report, formText } from '../patients/patientUI'
import type { PatientStore } from '../patients/patientUI'

export const stages = [
  { id: 'novo_lead', label: 'Novo Lead' }, { id: 'avaliacao_agendada', label: 'Avaliação Agendada' },
  { id: 'orcamento_enviado', label: 'Orçamento Enviado' }, { id: 'negociacao', label: 'Negociação' },
  { id: 'aprovado', label: 'Aprovado' }, { id: 'perdido', label: 'Perdido' },
] as const satisfies readonly { id: CrmLead['stage']; label: string }[]

export function LeadFormModal({ store, lead, onClose }: {
  store: PatientStore; lead: CrmLead | undefined; onClose: () => void
}) {
  const [error, setError] = useState('')
  return <PatientDialog title={lead ? 'Editar oportunidade' : 'Nova oportunidade'} onClose={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const patientId = formText(data, 'patient')
      const dentistId = formText(data, 'dentist')
      const result = store.saveCrmLead({
        name: formText(data, 'name'), phone: formText(data, 'phone'), interest: formText(data, 'interest'),
        estimatedValue: Number(formText(data, 'value')), stage: formText(data, 'stage') as CrmLead['stage'],
        source: formText(data, 'source'), notes: formText(data, 'notes'),
        ...(patientId && { patientId }), ...(dentistId && { dentistId }),
      }, lead?.id)
      if (result.ok) onClose()
      else setError(result.error)
    }}>
      <Report error={error} />
      <div className="form-grid">
        <Field label="Nome completo"><input name="name" defaultValue={lead?.name} required /></Field>
        <Field label="Telefone"><input name="phone" className="numeric" type="tel" defaultValue={lead?.phone} required /></Field>
        <Field label="Procedimento de interesse" wide><input name="interest" defaultValue={lead?.interest} required /></Field>
        <Field label="Valor estimado (R$)"><input name="value" className="numeric" type="number" min="0" step="0.01" defaultValue={lead?.estimatedValue ?? 0} required /></Field>
        <Field label="Etapa"><select name="stage" defaultValue={lead?.stage ?? 'novo_lead'}>
          {stages.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select></Field>
        <Field label="Origem"><select name="source" defaultValue={lead?.source ?? ''} required><option value="" disabled>Selecione</option>
          {lead && !LEAD_SOURCES.some((source) => source === lead.source) && <option>{lead.source}</option>}
          {LEAD_SOURCES.map((source) => <option key={source}>{source}</option>)}</select></Field>
        <Field label="Dentista"><select name="dentist" defaultValue={lead?.dentistId ?? ''}><option value="">Sem responsável</option>
          {store.state.dentists.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></Field>
        <Field label="Vincular paciente existente" wide><select name="patient" defaultValue={lead?.patientId ?? ''}><option value="">Sem vínculo</option>
          {store.state.patients.map(({ id, name, cpf }) => <option key={id} value={id}>{name} · {cpf}</option>)}</select></Field>
        <Field label="Observações" wide><textarea name="notes" defaultValue={lead?.notes} rows={3} /></Field>
      </div>
      <DialogActions onClose={onClose} />
    </form>
  </PatientDialog>
}
