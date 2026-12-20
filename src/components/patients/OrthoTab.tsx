import { Minus, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import type { OrthodonticCare } from '../../types/dental'
import { Field, Report, formText } from './patientUI'
import type { ClinicalTabProps } from './patientUI'

export function OrthoTab({ patient, store, readOnly }: ClinicalTabProps) {
  const existing = patient.ortho
  const [active, setActive] = useState(existing?.active ?? false)
  const [type, setType] = useState<OrthodonticCare['type']>(existing?.type ?? 'fixo')
  const [current, setCurrent] = useState(existing?.currentAligner?.toString() ?? '1')
  const [total, setTotal] = useState(existing?.totalAligners?.toString() ?? '')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const currentNumber = Number(current)
  const totalNumber = Number(total)
  const hasProgress = Number.isInteger(currentNumber) && currentNumber > 0 && currentNumber <= totalNumber

  function save(form: HTMLFormElement, next = currentNumber) {
    const data = new FormData(form)
    const lastMaintenance = formText(data, 'last')
    const nextMaintenance = formText(data, 'next')
    const ortho: OrthodonticCare = {
      active, type, notes: formText(data, 'notes'),
      ...(lastMaintenance && { lastMaintenance }), ...(nextMaintenance && { nextMaintenance }),
      ...(type === 'alinhador' && totalNumber > 0 && { currentAligner: next, totalAligners: totalNumber }),
    }
    const result = store.setPatientTracking(patient.id, { ortho })
    setError(result.ok ? '' : result.error)
    setMessage(result.ok ? 'Acompanhamento atualizado.' : '')
    if (result.ok && type === 'alinhador') setCurrent(String(next))
  }

  function advance(delta: number) {
    const form = formRef.current
    if (form?.reportValidity()) save(form, currentNumber + delta)
  }

  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Ortodontia</h2><p>Acompanhamento de aparelho fixo, alinhadores e manutenções.</p></div></div>
    <Report error={error} />
    <form ref={formRef} onSubmit={(event) => { event.preventDefault(); save(event.currentTarget) }} onChange={() => setMessage('')}>
      <fieldset disabled={readOnly}>
        <label className="switch-card ortho-switch"><span>Acompanhamento ortodôntico ativo</span>
          <input type="checkbox" role="switch" checked={active} onChange={(event) => setActive(event.target.checked)} /></label>
        <div className="form-grid">
          <Field label="Tipo de tratamento" wide><select value={type} onChange={(event) => setType(event.target.value === 'alinhador' ? 'alinhador' : 'fixo')}>
            <option value="fixo">Aparelho fixo</option><option value="alinhador">Alinhadores</option>
          </select></Field>
          {type === 'alinhador' && <>
            <Field label="Alinhador atual"><input type="number" min="1" max={totalNumber || undefined} className="numeric"
              value={current} onChange={(event) => setCurrent(event.target.value)} required={active || !!total} /></Field>
            <Field label="Total de alinhadores"><input type="number" min="1" className="numeric"
              value={total} onChange={(event) => setTotal(event.target.value)} required={active} /></Field>
            <div className="clinical-subpanel wide">
              <strong>{hasProgress ? 'Alinhador ' + currentNumber + ' de ' + totalNumber : 'Progresso dos alinhadores'}</strong>
              <progress className="clinical-progress" aria-label="Progresso dos alinhadores" max={totalNumber || 1} value={hasProgress ? currentNumber : 0} />
              {!readOnly && <div className="inline-actions ortho-buttons">
                <button type="button" className="button secondary" disabled={!active || !hasProgress || currentNumber <= 1} onClick={() => advance(-1)}><Minus size={15} /> Voltar</button>
                <button type="button" className="button secondary" disabled={!active || !hasProgress || currentNumber >= totalNumber} onClick={() => advance(1)}><Plus size={15} /> Avançar alinhador</button>
              </div>}
            </div>
          </>}
          <Field label="Última manutenção"><input type="date" name="last" className="numeric" defaultValue={existing?.lastMaintenance} /></Field>
          <Field label="Próxima manutenção"><input type="date" name="next" className="numeric" defaultValue={existing?.nextMaintenance} /></Field>
          <Field label="Mecânica, elásticos e attachments" wide><textarea name="notes" rows={3} defaultValue={existing?.notes} /></Field>
        </div>
        {!readOnly && <div className="clinical-actions"><button type="submit" className="button primary">Salvar ortodontia</button>
          {message && <span className="saved-message" role="status">{message}</span>}</div>}
      </fieldset>
    </form>
  </section>
}
