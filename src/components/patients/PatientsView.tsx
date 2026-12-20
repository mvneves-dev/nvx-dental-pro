import { ArrowUpRight, MessageCircle, Plus, Search, UsersRound } from 'lucide-react'
import { useState } from 'react'
import type { Patient } from '../../types/dental'
import { foldText, initials, whatsappHref } from '../../utils/clinic'
import { calculateAge, formatDateBR, localDateISO } from '../../utils/format'
import { PatientChartView } from './PatientChartView'
import { PatientFormModal } from './PatientFormModal'
import { patientStatuses } from './patientUI'
import type { PatientStore } from './patientUI'

export function PatientsView({ store, patientId, onPatient, onBack }: {
  store: PatientStore; patientId: string | undefined; onPatient: (id: string) => void; onBack: () => void
}) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [insurance, setInsurance] = useState('')
  const [returnPending, setReturnPending] = useState(false)
  const [adding, setAdding] = useState(false)
  const patients = store.state.patients
  const patient = patients.find(({ id }) => id === patientId)
  if (patient) return <PatientChartView key={patient.id} patient={patient} store={store} onBack={onBack} onPatient={onPatient} />

  const term = foldText(query.trim())
  const digits = term.replace(/\D/g, '')
  const today = localDateISO(new Date())
  const bookedReturns = new Set(store.state.appointments.filter((entry) => entry.type === 'retorno' &&
    entry.date >= today && (entry.status === 'agendado' || entry.status === 'confirmado' || entry.status === 'em_atendimento'))
    .map(({ patientId: id }) => id))
  const insurances = [...new Set(patients.flatMap((person) => person.insurance ? [person.insurance] : []))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const filtered = patients.filter((person) => {
    const matchesQuery = !term || foldText(person.name).includes(term) ||
      (!/\p{L}/u.test(term) && !!digits && [person.cpf, person.phone].some((value) => value.replace(/\D/g, '').includes(digits)))
    return matchesQuery && (!status || status === person.status) &&
      (!insurance || (insurance === '__none' ? !person.insurance : person.insurance === insurance)) &&
      (!returnPending || (!!person.returnDueDate && person.status !== 'inativo' &&
        (person.returnDueDate < today || !bookedReturns.has(person.id))))
  }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  function openSaved(person: Patient) { setAdding(false); onPatient(person.id) }

  return <div className="view-stack">
    <div className="view-intro"><div><h1>Pacientes</h1><p>Consulte cadastros, retornos e prontuários clínicos.</p></div>
      <button type="button" className="button primary" onClick={() => setAdding(true)}><Plus size={17} /> Novo paciente</button>
    </div>
    <section className="panel patient-directory">
      <div className="patient-section-heading"><span className="metric-icon tone-teal"><UsersRound size={18} /></span>
        <h2>Pacientes cadastrados</h2><span className="count-label numeric">{filtered.length}</span></div>
      <div className="patient-filters">
        <label className="directory-search"><Search size={16} /><input value={query} placeholder="Nome, CPF ou telefone"
          aria-label="Buscar paciente por nome, CPF ou telefone" onChange={(event) => setQuery(event.target.value)} /></label>
        <select className="compact-field" aria-label="Filtrar por status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Todos os status</option>{Object.entries(patientStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
        <select className="compact-field" aria-label="Filtrar por convênio" value={insurance} onChange={(event) => setInsurance(event.target.value)}>
          <option value="">Todos os convênios</option><option value="__none">Sem convênio</option>
          {insurances.map((value) => <option key={value}>{value}</option>)}
        </select>
        <label className="check-pill"><input type="checkbox" checked={returnPending} onChange={(event) => setReturnPending(event.target.checked)} /> Retorno pendente ou vencido</label>
      </div>
      <div className="patient-table-wrap"><table className="patient-table">
        <thead><tr><th>Paciente</th><th>Idade</th><th>Telefone</th><th>Convênio</th><th>Retorno</th><th>Status</th><th><span className="sr-only">Ações</span></th></tr></thead>
        <tbody>{filtered.map((person) => {
          const whatsapp = whatsappHref(person.phone, 'Olá, ' + person.name.split(' ')[0] + '! Aqui é da NVX Odonto.')
          return <tr key={person.id}>
            <td><button type="button" className="patient-name-button" onClick={() => onPatient(person.id)}>
              <span className="avatar">{initials(person.name)}</span><span><strong>{person.name}</strong><small className="numeric">{person.cpf}</small></span></button></td>
            <td className="numeric">{calculateAge(person.birthDate)}</td>
            <td><span className="inline-actions"><span className="numeric">{person.phone || '—'}</span>
              {whatsapp && <a className="icon-button whats" target="_blank" rel="noreferrer" href={whatsapp} aria-label={'WhatsApp de ' + person.name}><MessageCircle size={16} /></a>}
            </span></td>
            <td>{person.insurance || '—'}</td>
            <td className={'numeric' + (person.returnDueDate && person.returnDueDate < today && person.status !== 'inativo' ? ' overdue-date' : '')}>
              {person.returnDueDate ? formatDateBR(person.returnDueDate) : '—'}</td>
            <td><span className={'patient-status patient-status-' + person.status}>{patientStatuses[person.status]}</span></td>
            <td><button type="button" className="text-button" onClick={() => onPatient(person.id)}>Abrir prontuário <ArrowUpRight size={14} /></button></td>
          </tr>
        })}</tbody>
      </table></div>
      {!filtered.length && <p className="empty-copy directory-empty">Nenhum paciente corresponde aos filtros.</p>}
    </section>
    {adding && <PatientFormModal store={store} onClose={() => setAdding(false)} onSaved={openSaved} />}
  </div>
}
