import { useState } from 'react'
import type { FormEvent } from 'react'
import { formatDateBR } from '../../utils/format'
import { Field, formText, Report } from './patientUI'
import type { ClinicalTabProps } from './patientUI'

const switches = [
  { name: 'bleedingIssues', label: 'Problemas de sangramento' },
  { name: 'pregnant', label: 'Gestante' },
  { name: 'smoker', label: 'Fumante' },
] as const

export function AnamnesisTab({ patient, store, readOnly }: ClinicalTabProps) {
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const info = patient.anamnesis
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const result = store.updateAnamnesis(patient.id, {
      allergies: formText(data, 'allergies'), medications: formText(data, 'medications'),
      chronicConditions: formText(data, 'chronicConditions'), bloodPressure: formText(data, 'bloodPressure'),
      observations: formText(data, 'observations'), bleedingIssues: data.has('bleedingIssues'),
      pregnant: data.has('pregnant'), smoker: data.has('smoker'),
    })
    setError(result.ok ? '' : result.error)
    setSaved(result.ok)
  }
  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Anamnese</h2><p>Histórico de saúde e informações do atendimento.</p></div>
      <span className="clinical-stamp">Atualizada em <time className="numeric" dateTime={info.updatedAt}>{formatDateBR(info.updatedAt)}</time></span>
    </div>
    <form onSubmit={submit} onChange={() => setSaved(false)} key={info.updatedAt}>
      <Report error={error} />
      <fieldset disabled={readOnly}>
        <div className="switch-grid">{switches.map(({ name, label }) => <label className="switch-card" key={name}>
          <span>{label}</span><input type="checkbox" role="switch" name={name} defaultChecked={info[name]} /></label>)}</div>
        <div className="form-grid">
          <Field label="Alergias"><textarea name="allergies" rows={2} defaultValue={info.allergies} /></Field>
          <Field label="Medicamentos em uso"><textarea name="medications" rows={2} defaultValue={info.medications} /></Field>
          <Field label="Condições crônicas"><textarea name="chronicConditions" rows={2} defaultValue={info.chronicConditions} /></Field>
          <Field label="Pressão arterial"><input name="bloodPressure" className="numeric" placeholder="Ex.: 120/80 mmHg" defaultValue={info.bloodPressure} /></Field>
          <Field label="Observações clínicas" wide><textarea name="observations" rows={3} defaultValue={info.observations} /></Field>
        </div>
        {!readOnly && <div className="clinical-actions"><button type="submit" className="button primary">Salvar anamnese</button>
          {saved && <span className="saved-message" role="status">Anamnese atualizada.</span>}</div>}
      </fieldset>
    </form>
  </section>
}
