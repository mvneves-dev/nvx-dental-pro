import { useState } from 'react'
import type { Context } from '../PatientFormDrawer'
import { commonAlerts } from '../../../data/clinicalCatalog'
import { generateId } from '../../../utils/dentalEngine'
export function AnamnesisTab({ g, p }: Context) {
  const [notes, set] = useState(p.anamnesisNotes),
    can = g.s.activeRole !== 'reception'
  function save(anamnesisAlerts = p.anamnesisAlerts, anamnesisNotes = p.anamnesisNotes) {
    return g.toast.report(
      g.store.updatePatientAnamnesis(p.id, { anamnesisAlerts, anamnesisNotes }),
      'Anamnese atualizada.',
    )
  }
  function add(label: string, critical: boolean, details = '') {
    if (!label.trim() || p.anamnesisAlerts.some((a) => a.label.toLowerCase() === label.trim().toLowerCase()))
      return g.toast.notify('Informe um alerta novo.', 'warning')
    return save([
      ...p.anamnesisAlerts,
      { id: generateId(), label: label.trim(), severity: critical ? 'critico' : 'atencao', details },
    ])
  }
  return (
    <section className="surface space-y-4 p-4">
      <b>Alertas clínicos</b>
      {p.anamnesisAlerts.map((a) => (
        <div key={a.id} className={'alert bar ' + a.severity}>
          {a.label} · {a.details}
          {can && (
            <button
              className="btn ml-auto"
              onClick={() => save(p.anamnesisAlerts.filter((x) => x.id !== a.id))}
            >
              Remover
            </button>
          )}
        </div>
      ))}
      {can ? (
        <>
          <div className="bar">
            {commonAlerts.map((x, i) => (
              <button key={x} className="btn" onClick={() => add(x, i < 4 || i === 7)}>
                {x}
              </button>
            ))}
          </div>
          <form
            className="bar"
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              if (
                add(String(data.get('name')), data.get('severity') === 'Crítico', String(data.get('details')))
              )
                e.currentTarget.reset()
            }}
          >
            <input required placeholder="Novo alerta" name="name" />
            <select name="severity">
              <option>Atenção</option>
              <option>Crítico</option>
            </select>
            <input className="flex-1" name="details" placeholder="Detalhes" />
            <button className="btn">Adicionar alerta</button>
          </form>
        </>
      ) : (
        <small>Somente leitura</small>
      )}
      <label>
        Histórico médico e observações
        <textarea
          className="h-44! py-2!"
          readOnly={!can}
          value={notes}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {can && (
        <button className="btn primary" onClick={() => save(p.anamnesisAlerts, notes)}>
          Salvar histórico
        </button>
      )}
    </section>
  )
}
