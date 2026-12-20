import { useState } from 'react'
import type { FormEvent } from 'react'
import { LEAD_SOURCES } from '../../types/dental'
import type { CrmLead, LeadSource, Patient } from '../../types/dental'
import { localDateISO } from '../../utils/format'
import { DialogActions, Field, PatientDialog, Report, formText, patientStatuses } from './patientUI'
import type { PatientStore } from './patientUI'

export function PatientFormModal({ patient, lead, store, onClose, onSaved }: {
  patient?: Patient; lead?: CrmLead; store: PatientStore; onClose: () => void; onSaved: (patient: Patient) => void
}) {
  const [error, setError] = useState('')
  const [source, setSource] = useState<LeadSource | ''>(patient?.leadSource ?? LEAD_SOURCES.find((value) => value === lead?.source) ?? '')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const fields = {
      name: formText(data, 'name'), cpf: formText(data, 'cpf'), birthDate: formText(data, 'birthDate'),
      phone: formText(data, 'phone'), email: formText(data, 'email'), address: formText(data, 'address'),
      status: formText(data, 'status') as Patient['status'],
    }
    const insurance = formText(data, 'insurance')
    const referredByPatientId = formText(data, 'referrer')
    const returnDueDate = formText(data, 'returnDueDate')
    const leadSource = source || (referredByPatientId ? 'Indicação' : '')
    const result = patient ? store.updatePatient(patient.id, {
      ...fields, insurance: insurance || null, leadSource: leadSource || null,
      referredByPatientId: referredByPatientId || null, returnDueDate: returnDueDate || null,
    }) : store.createPatient({
      ...fields,
      ...(insurance && { insurance }), ...(leadSource && { leadSource }),
      ...(referredByPatientId && { referredByPatientId }), ...(returnDueDate && { returnDueDate }),
    }, lead?.id)
    if (result.ok) onSaved(result.data)
    else setError(result.error)
  }

  return <PatientDialog title={patient ? 'Editar cadastro' : lead ? 'Converter oportunidade em paciente' : 'Novo paciente'} onClose={onClose}>
    <form onSubmit={submit}>
      <Report error={error} />
      <div className="form-grid">
        <Field label="Nome completo" wide><input name="name" defaultValue={patient?.name ?? lead?.name} required /></Field>
        <Field label="CPF"><input name="cpf" className="numeric" inputMode="numeric" maxLength={14} pattern="[0-9]{11}|[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2}" title="Informe 11 dígitos, com ou sem pontuação" defaultValue={patient?.cpf} required /></Field>
        <Field label="Nascimento"><input name="birthDate" type="date" className="numeric" max={localDateISO(new Date())} defaultValue={patient?.birthDate} required /></Field>
        <Field label="Telefone"><input name="phone" type="tel" className="numeric" defaultValue={patient?.phone ?? lead?.phone} /></Field>
        <Field label="E-mail"><input name="email" type="email" defaultValue={patient?.email} /></Field>
        <Field label="Endereço" wide><input name="address" defaultValue={patient?.address} /></Field>
        <Field label="Convênio"><input name="insurance" defaultValue={patient?.insurance} /></Field>
        <Field label="Status"><select name="status" defaultValue={patient?.status ?? 'ativo'}>
          {Object.entries(patientStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></Field>
        <Field label="Origem do contato"><select value={source} onChange={(event) => setSource(event.target.value as LeadSource | '')}>
          <option value="">Selecione</option>{LEAD_SOURCES.map((value) => <option key={value}>{value}</option>)}
        </select></Field>
        <Field label="Paciente que indicou"><select name="referrer" defaultValue={patient?.referredByPatientId ?? ''}
          onChange={(event) => { if (event.target.value) setSource('Indicação') }}>
          <option value="">Nenhum</option>
          {[...store.state.patients].filter(({ id }) => id !== patient?.id).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
            .map((entry) => <option value={entry.id} key={entry.id}>{entry.name}</option>)}
        </select></Field>
        <Field label="Retorno sugerido"><input name="returnDueDate" type="date" className="numeric" defaultValue={patient?.returnDueDate} /></Field>
      </div>
      <DialogActions onClose={onClose} />
    </form>
  </PatientDialog>
}
