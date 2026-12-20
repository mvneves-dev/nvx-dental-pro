import { GripVertical, MessageCircle, Pencil, Plus, UserRoundPlus } from 'lucide-react'
import { useState } from 'react'
import type { CrmLead } from '../../types/dental'
import { initials, whatsappHref } from '../../utils/clinic'
import { formatBRL } from '../../utils/format'
import { Feedback, ModuleTabs, ReadOnlyNotice } from '../operationsUI'
import { PatientFormModal } from '../patients/PatientFormModal'
import type { PatientStore } from '../patients/patientUI'
import { LeadFormModal, stages } from './LeadFormModal'
import { RecoveryPanel } from './RecoveryPanel'
import { ReferralReport } from './ReferralReport'

const tabs = [
  { id: 'pipeline', label: 'Funil de oportunidades' },
  { id: 'recovery', label: 'Recuperação e campanhas' },
  { id: 'referrals', label: 'Indicações' },
] as const
const followUps: Record<CrmLead['stage'], string> = {
  novo_lead: 'Podemos ajudar com as primeiras informações ou marcar uma avaliação?',
  avaliacao_agendada: 'Gostaríamos de confirmar se você precisa de alguma informação para a sua avaliação.',
  orcamento_enviado: 'Conseguiu analisar o orçamento que enviamos? Podemos esclarecer suas dúvidas.',
  negociacao: 'Podemos retomar a conversa sobre o orçamento e esclarecer as condições apresentadas?',
  aprovado: 'Estamos à disposição para combinar os próximos atendimentos.',
  perdido: 'Se quiser retomar o atendimento em outro momento, estamos à disposição.',
}

export function CrmView({ store, today, onPatient }: {
  store: PatientStore; today: string; onPatient: (id: string) => void
}) {
  const { state } = store
  const readOnly = state.activeRole === 'dentist'
  const [section, setSection] = useState<(typeof tabs)[number]['id']>('pipeline')
  const [editor, setEditor] = useState<{ lead?: CrmLead }>()
  const [convert, setConvert] = useState<CrmLead>()
  const [dragging, setDragging] = useState<string>()
  const [highlight, setHighlight] = useState<CrmLead['stage']>()
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const activeSection = readOnly && section === 'referrals' ? 'pipeline' : section

  function move(id: string, stage: CrmLead['stage']) {
    const lead = store.state.crmLeads.find((item) => item.id === id)
    if (!lead || readOnly || lead.stage === stage) return
    const result = store.moveCrmLead(lead.id, stage)
    setError(result.ok ? '' : result.error)
    setSuccess(result.ok ? lead.name + ' movido para ' + stages.find((entry) => entry.id === stage)?.label + '.' : '')
  }

  return <div className="view-stack">
    <div className="view-intro"><div><h1>CRM &amp; Orçamentos</h1><p>Acompanhe oportunidades, retome propostas e veja a origem dos pacientes.</p></div>
      {!readOnly && <button type="button" className="button primary" onClick={() => setEditor({})}><Plus size={17} /> Nova oportunidade</button>}
    </div>
    <ModuleTabs items={readOnly ? tabs.filter(({ id }) => id !== 'referrals') : tabs} selected={activeSection} onSelect={setSection} />
    {readOnly && <ReadOnlyNotice>Consulta de oportunidades e orçamentos.</ReadOnlyNotice>}
    <Feedback error={error} success={success} />
    {activeSection === 'pipeline' && <div className="crm-board-scroll" aria-label="Funil de oportunidades">
      <div className="crm-board">{stages.map(({ id, label }) => {
        const leads = state.crmLeads.filter(({ stage }) => stage === id)
        const total = leads.reduce((sum, lead) => sum + lead.estimatedValue, 0)
        return <section className={'crm-column crm-' + id + (highlight === id ? ' crm-drop-target' : '')} key={id}
          onDragOver={(event) => {
            if (dragging && !readOnly) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setHighlight(id) }
          }}
          onDragLeave={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setHighlight(undefined)
          }}
          onDrop={(event) => {
            if (!dragging || readOnly) return
            event.preventDefault()
            const value = event.dataTransfer.getData('text/plain')
            if (value === dragging) move(value, id)
            setDragging(undefined); setHighlight(undefined)
          }}>
          <header><div><i /><h2>{label}</h2><span className="count-label numeric">{leads.length}</span></div>
            <strong className="numeric">{formatBRL(total)}</strong></header>
          {!leads.length && <p className="crm-empty">Nenhuma oportunidade</p>}
          {leads.map((lead) => {
            const dentist = state.dentists.find(({ id }) => id === lead.dentistId)
            const whatsapp = whatsappHref(lead.phone, 'Olá, ' + lead.name.split(' ')[0] + '! Aqui é da ' + state.clinic.name +
              '. ' + followUps[lead.stage])
            return <article className="crm-card" key={lead.id} draggable={!readOnly} onDragStart={(event) => {
              if (readOnly) return
              event.dataTransfer.setData('text/plain', lead.id)
              event.dataTransfer.effectAllowed = 'move'
              setDragging(lead.id)
            }} onDragEnd={() => { setDragging(undefined); setHighlight(undefined) }}>
              <div className="crm-card-head"><span className="avatar">{initials(lead.name)}</span>
                {lead.patientId ? <button type="button" className="patient-link" onClick={() => onPatient(lead.patientId!)}>
                  <strong>{lead.name}</strong></button> : <strong>{lead.name}</strong>}
                {!readOnly && <GripVertical size={15} className="crm-grip" aria-hidden="true" />}
              </div>
              <div className="crm-phone"><span className="numeric">{lead.phone}</span>
                {!readOnly && whatsapp && <a className="icon-button whats" href={whatsapp} target="_blank" rel="noreferrer"
                  aria-label={'Follow-up WhatsApp de ' + lead.name}><MessageCircle size={15} /></a>}</div>
              <p className="crm-interest">{lead.interest}</p>
              <span className="patient-status">{lead.source}</span>
              <strong className="crm-card-value numeric">{formatBRL(lead.estimatedValue)}</strong>
              <p className="clinical-stamp">{dentist?.name ?? 'Sem dentista atribuído'}</p>
              {!readOnly && <div className="crm-card-controls">
                <select className="compact-field" aria-label={'Mover etapa de ' + lead.name} value={lead.stage}
                  onChange={(event) => move(lead.id, event.target.value as CrmLead['stage'])}>
                  {stages.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                </select>
                <button type="button" className="icon-button" onClick={() => setEditor({ lead })} aria-label={'Editar ' + lead.name}><Pencil size={14} /></button>
                {!lead.patientId && <button type="button" className="text-button" onClick={() => setConvert(lead)}><UserRoundPlus size={15} /> Converter em paciente</button>}
              </div>}
            </article>
          })}
        </section>
      })}</div>
    </div>}
    {activeSection === 'recovery' && <RecoveryPanel state={state} today={today} readOnly={readOnly} onPatient={onPatient} />}
    {activeSection === 'referrals' && <ReferralReport state={state} onPatient={onPatient} />}
    {!readOnly && editor && <LeadFormModal store={store} lead={editor.lead} onClose={() => setEditor(undefined)} />}
    {!readOnly && convert && <PatientFormModal store={store} lead={convert} onClose={() => setConvert(undefined)}
      onSaved={(patient) => { setConvert(undefined); onPatient(patient.id) }} />}
  </div>
}
