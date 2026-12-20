import { LEAD_SOURCES } from '../../types/dental'
import type { DentalState } from '../../types/dental'
import { foldText, isApprovedPlan } from '../../utils/clinic'
import { calculatePlanTotals, formatBRL } from '../../utils/format'

export function ReferralReport({ state, onPatient }: { state: DentalState; onPatient: (id: string) => void }) {
  const ranking = state.patients.flatMap((referrer) => {
    const people = state.patients.filter((patient) => patient.referredByPatientId === referrer.id)
    if (!people.length) return []
    const ids = new Set(people.map(({ id }) => id))
    const active = people.filter(({ status }) => status === 'em_tratamento').length
    const value = state.treatmentPlans.filter((plan) => ids.has(plan.patientId) && isApprovedPlan(plan.status))
      .reduce((total, plan) => total + calculatePlanTotals(plan).netTotal, 0)
    return [{ referrer, count: people.length, active, value }]
  }).sort((a, b) => b.count - a.count || b.value - a.value || a.referrer.name.localeCompare(b.referrer.name, 'pt-BR'))
  const sources = LEAD_SOURCES.map((label) => ({ label, count: state.crmLeads.filter(({ source }) => foldText(source) === foldText(label)).length }))
  return <div className="operations-split">
    <section className="panel clinical-panel">
      <div className="section-head"><div><h2>Ranking de indicações</h2><p>Pacientes trazidos e valor líquido dos planos aprovados.</p></div></div>
      {!ranking.length ? <p className="empty-copy">Nenhuma indicação registrada.</p> : <div className="patient-table-wrap ops-table">
        <table className="patient-table"><thead><tr><th>Paciente indicador</th><th>Indicados</th><th>Em tratamento</th><th>Valor aprovado</th></tr></thead>
          <tbody>{ranking.map(({ referrer, count, active, value }, index) => <tr key={referrer.id}>
            <td><span className="numeric rank-number">{index + 1}</span><button type="button" className="text-button" onClick={() => onPatient(referrer.id)}>{referrer.name}</button></td>
            <td className="numeric">{count}</td><td className="numeric">{active}</td><td className="numeric">{formatBRL(value)}</td>
          </tr>)}</tbody></table>
      </div>}
    </section>
    <section className="panel clinical-panel">
      <div className="section-head"><div><h2>Origem dos leads</h2><p>Participação de cada canal no funil.</p></div></div>
      <div className="source-bars">{sources.map(({ label, count }) => <div key={label}>
        <span>{label}</span><progress className="clinical-progress" aria-label={label} max={state.crmLeads.length || 1} value={count} />
        <strong className="numeric">{count}</strong>
      </div>)}</div>
    </section>
  </div>
}
