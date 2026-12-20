import { ArrowUpRight, Cake, MessageCircle, RotateCcw } from 'lucide-react'
import type { DentalState, Patient } from '../../types/dental'
import { whatsappHref } from '../../utils/clinic'
import { calculatePlanTotals, formatBRL, formatDateBR } from '../../utils/format'

function Contact({ patient, message, label }: { patient: Patient; message: string; label: string }) {
  const href = whatsappHref(patient.phone, message)
  return href ? <a className="text-button" href={href} target="_blank" rel="noreferrer"><MessageCircle size={15} /> {label}</a> :
    <span className="clinical-stamp">Telefone indisponível</span>
}

export function RecoveryPanel({ state, today, readOnly, onPatient }: {
  state: DentalState; today: string; readOnly: boolean; onPatient: (id: string) => void
}) {
  const clinic = state.clinic.name
  const plans = state.treatmentPlans.filter(({ status }) => status === 'orcamento').sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const birthdays = state.patients.filter((patient) => patient.status !== 'inativo' && patient.birthDate.slice(5, 7) === today.slice(5, 7))
    .sort((a, b) => a.birthDate.slice(8).localeCompare(b.birthDate.slice(8)))
  const scheduled = new Set(state.appointments.filter((appointment) => appointment.type === 'retorno' && appointment.date >= today &&
    (appointment.status === 'agendado' || appointment.status === 'confirmado' || appointment.status === 'em_atendimento'))
    .map(({ patientId }) => patientId))
  const returns = state.patients.filter((patient) => patient.status !== 'inativo' && patient.returnDueDate &&
    (patient.returnDueDate < today || !scheduled.has(patient.id)))
    .sort((a, b) => (a.returnDueDate ?? '').localeCompare(b.returnDueDate ?? ''))
  const greet = (patient: Patient) => 'Olá, ' + patient.name.split(' ')[0] + '! Aqui é da ' + clinic + '. '

  return <div className="view-stack">
    <section className="panel clinical-panel">
      <div className="section-head"><div><h2>Orçamentos em aberto</h2><p>Propostas que aguardam aprovação.</p></div></div>
      {!plans.length ? <p className="empty-copy">Nenhum orçamento em aberto.</p> : <div className="patient-table-wrap ops-table"><table className="patient-table">
        <thead><tr><th>Paciente e orçamento</th><th>Emissão</th><th>Valor</th><th>Ações</th></tr></thead>
        <tbody>{plans.map((plan) => {
          const patient = state.patients.find(({ id }) => id === plan.patientId)
          return <tr key={plan.id}>
            <td><strong>{patient?.name ?? 'Paciente indisponível'}</strong><small className="cell-detail">{plan.title}</small></td>
            <td className="numeric">{formatDateBR(plan.createdAt)}</td><td className="numeric">{formatBRL(calculatePlanTotals(plan).netTotal)}</td>
            <td>{patient && <div className="inline-actions"><button type="button" className="text-button" onClick={() => onPatient(patient.id)}>
              Abrir prontuário <ArrowUpRight size={14} /></button>
              {!readOnly && <Contact patient={patient} label="Enviar follow-up WhatsApp"
                message={greet(patient) + 'Gostaria de retomar o orçamento apresentado? Estamos à disposição para tirar suas dúvidas.'} />}
            </div>}</td>
          </tr>
        })}</tbody>
      </table></div>}
    </section>
    {!readOnly && <section className="clinical-flow">
      <div className="section-title"><h2>Campanhas WhatsApp</h2></div>
      <div className="operations-split equal">
        <article className="panel clinical-panel">
          <div className="patient-section-heading"><span className="metric-icon tone-violet"><Cake size={17} /></span>
            <h2>Aniversariantes do mês</h2><span className="count-label numeric">{birthdays.length}</span></div>
          {!birthdays.length && <p className="empty-copy">Nenhum aniversariante neste mês.</p>}
          {birthdays.map((patient) => <div className="campaign-row" key={patient.id}>
            <button type="button" className="patient-link" onClick={() => onPatient(patient.id)}><strong>{patient.name}</strong>
              <small className="numeric">{formatDateBR(patient.birthDate).slice(0, 5)}</small></button>
            <Contact patient={patient} label="Abrir WhatsApp" message={greet(patient) + 'A equipe deseja um feliz aniversário!'} />
          </div>)}
        </article>
        <article className="panel clinical-panel">
          <div className="patient-section-heading"><span className="metric-icon tone-teal"><RotateCcw size={17} /></span>
            <h2>Retornos pendentes ou vencidos</h2><span className="count-label numeric">{returns.length}</span></div>
          {!returns.length && <p className="empty-copy">Nenhum paciente aguardando retorno.</p>}
          {returns.map((patient) => <div className="campaign-row" key={patient.id}>
            <button type="button" className="patient-link" onClick={() => onPatient(patient.id)}><strong>{patient.name}</strong>
              <small className="numeric">{formatDateBR(patient.returnDueDate ?? '')}</small></button>
            <Contact patient={patient} label="Abrir WhatsApp" message={greet(patient) + 'Podemos combinar uma data para seu retorno?'} />
          </div>)}
        </article>
      </div>
    </section>}
  </div>
}
