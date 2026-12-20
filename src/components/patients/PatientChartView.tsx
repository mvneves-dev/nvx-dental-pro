import {
  ArrowLeft, ClipboardList, FileText, Images, LockKeyhole, MessageCircle, Pencil, ScanFace,
  ShieldAlert, Stethoscope, Wallet,
} from 'lucide-react'
import { useState } from 'react'
import type { Patient } from '../../types/dental'
import { foldText, initials, whatsappHref } from '../../utils/clinic'
import { calculateAge, formatDateBR } from '../../utils/format'
import { AnamnesisTab } from './AnamnesisTab'
import { DocumentsTab } from './DocumentsTab'
import { EvolutionsTab } from './EvolutionsTab'
import { GalleryTab } from './GalleryTab'
import { HofTab } from './HofTab'
import { OdontogramTab } from './OdontogramTab'
import { OrthoTab } from './OrthoTab'
import { PatientFormModal } from './PatientFormModal'
import { TreatmentsTab } from './TreatmentsTab'
import { Report, patientStatuses } from './patientUI'
import type { PatientStore } from './patientUI'

const tabs = [
  { id: 'anamnesis', label: 'Anamnese', icon: ClipboardList },
  { id: 'odontogram', label: 'Odontograma', icon: ScanFace },
  { id: 'hof', label: 'Faceograma HOF', icon: ScanFace },
  { id: 'ortho', label: 'Ortodontia', icon: Stethoscope },
  { id: 'evolutions', label: 'Evoluções', icon: ClipboardList },
  { id: 'gallery', label: 'Galeria', icon: Images },
  { id: 'treatments', label: 'Orçamentos', icon: Wallet },
  { id: 'documents', label: 'Documentos', icon: FileText },
] as const

function clinicalEntry(value: string) {
  const text = foldText(value.trim()).replace(/[.!]$/, '')
  return text && !/^(?:nenhum(?:a)?(?: (?:relatad[ao]|informad[ao]|conhecid[ao]))?|nao|nega(?: alergias| comorbidades)?|sem (?:alergias|comorbidades|condicoes cronicas)|n\/a|-)$/i.test(text)
}

export function PatientChartView({ patient, store, onBack, onPatient }: {
  patient: Patient; store: PatientStore; onBack: () => void; onPatient: (id: string) => void
}) {
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('anamnesis')
  const [editing, setEditing] = useState(false)
  const [contractPlanId, setContractPlanId] = useState<string>()
  const [error, setError] = useState('')
  const readOnly = store.state.activeRole === 'reception'
  const referrer = store.state.patients.find(({ id }) => id === patient.referredByPatientId)
  const href = whatsappHref(patient.phone, 'Olá, ' + patient.name.split(' ')[0] + '! Aqui é da NVX Odonto.')
  const { allergies, bleedingIssues, pregnant, chronicConditions } = patient.anamnesis
  const alerts = [
    clinicalEntry(allergies) ? 'Alergias: ' + allergies : '',
    bleedingIssues ? 'Problema de sangramento' : '',
    pregnant ? 'Gestação informada' : '',
    clinicalEntry(chronicConditions) ? 'Condições crônicas: ' + chronicConditions : '',
  ].filter(Boolean)
  const props = { patient, store, readOnly }

  return <div className="view-stack patient-chart">
    <button type="button" className="text-button back-button" onClick={onBack}><ArrowLeft size={16} /> Voltar para pacientes</button>
    <section className="panel chart-identity">
      <div className="chart-identity-main">
        <span className="avatar chart-avatar">{initials(patient.name)}</span>
        <div><h1>{patient.name}</h1>
          <div className="patient-meta"><span className="numeric">{calculateAge(patient.birthDate)} anos</span>
            <span>CPF <span className="numeric">{patient.cpf}</span></span><span>{patient.insurance || 'Sem convênio'}</span>
          </div>
          <div className="patient-meta">
            {referrer && <span>Indicação de <button type="button" className="text-button" onClick={() => onPatient(referrer.id)}>{referrer.name}</button></span>}
            {patient.returnDueDate && <span>Retorno em <time className="numeric" dateTime={patient.returnDueDate}>{formatDateBR(patient.returnDueDate)}</time></span>}
          </div>
        </div>
      </div>
      <div className="chart-identity-actions">
        <select className={'compact-field patient-status patient-status-' + patient.status} aria-label="Status do paciente" value={patient.status}
          onChange={(event) => {
            const result = store.updatePatient(patient.id, { status: event.target.value as Patient['status'] })
            setError(result.ok ? '' : result.error)
          }}>
          {Object.entries(patientStatuses).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
        {href && <a className="button secondary whats" href={href} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>}
        <button type="button" className="button secondary" onClick={() => setEditing(true)}><Pencil size={15} /> Editar cadastro</button>
      </div>
    </section>
    <Report error={error} />
    {!!alerts.length && <aside className="clinical-alert" aria-label="Alertas clínicos">
      <ShieldAlert size={19} /><div><strong>Alertas clínicos</strong><ul>{alerts.map((message) => <li key={message}>{message}</li>)}</ul></div>
    </aside>}
    <nav className="panel chart-tabs" aria-label="Seções do prontuário">
      {tabs.map(({ id, label, icon: Icon }) => <button type="button" key={id} aria-current={tab === id ? 'page' : undefined}
        onClick={() => { setTab(id); if (id !== 'documents') setContractPlanId(undefined) }}><Icon size={15} />{label}</button>)}
    </nav>
    {readOnly && tab !== 'gallery' && <p className="clinical-readonly"><LockKeyhole size={14} /> Somente leitura para recepção{tab === 'documents' ? ' · impressão disponível' : ''}.</p>}
    {tab === 'anamnesis' && <AnamnesisTab {...props} />}
    {tab === 'odontogram' && <OdontogramTab {...props} />}
    {tab === 'hof' && <HofTab {...props} />}
    {tab === 'ortho' && <OrthoTab {...props} />}
    {tab === 'evolutions' && <EvolutionsTab {...props} />}
    {tab === 'gallery' && <GalleryTab {...props} />}
    {tab === 'treatments' && <TreatmentsTab {...props} onContract={(id) => { setContractPlanId(id); setTab('documents') }} />}
    {tab === 'documents' && <DocumentsTab {...props} contractPlanId={contractPlanId} onContractOpened={() => setContractPlanId(undefined)} />}
    {editing && <PatientFormModal patient={patient} store={store} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
  </div>
}
