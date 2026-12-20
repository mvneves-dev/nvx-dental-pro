import { FilePlus2, FileText, PenLine, Printer } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import type { ClinicalDocument, DentalState, Dentist, Patient, TreatmentPlan } from '../../types/dental'
import { isApprovedPlan } from '../../utils/clinic'
import { calculatePlanTotals, formatBRL, formatDateBR } from '../../utils/format'
import { SignatureCanvas } from './SignatureCanvas'
import { DentistOptions, DialogActions, Field, PatientDialog, Report, formText } from './patientUI'
import type { ClinicalTabProps, PatientStore } from './patientUI'

const documentTypes: Record<ClinicalDocument['type'], string> = {
  receita: 'Receita', atestado: 'Atestado', encaminhamento: 'Encaminhamento',
  contrato: 'Contrato de tratamento', termo_consentimento: 'Termo de consentimento',
}

function contractText(plan: TreatmentPlan) {
  const totals = calculatePlanTotals(plan)
  return [
    'Plano de tratamento: ' + plan.title,
    'Procedimentos previstos:',
    ...plan.items.map((item) => '• ' + item.procedureName + (item.toothNumber ? ' — dente ' + item.toothNumber : '') + ': ' + formatBRL(item.price)),
    '',
    'Subtotal: ' + formatBRL(totals.subtotal),
    'Desconto: ' + formatBRL(totals.discountAmount),
    'Valor total: ' + formatBRL(totals.netTotal),
    'Pagamento em ' + plan.installments + (plan.installments === 1 ? ' parcela.' : ' parcelas.'),
  ].join('\n')
}

function DocumentForm({ patient, store, source, onClose, onSaved }: {
  patient: Patient; store: PatientStore; source: TreatmentPlan | undefined
  onClose: () => void; onSaved: (document: ClinicalDocument) => void
}) {
  const [type, setType] = useState<ClinicalDocument['type']>(source ? 'contrato' : 'receita')
  const [planId, setPlanId] = useState(source?.id ?? '')
  const [content, setContent] = useState(source ? contractText(source) : '')
  const [sign, setSign] = useState(false)
  const [signature, setSignature] = useState<string | null>(null)
  const [error, setError] = useState('')
  const plans = store.state.treatmentPlans.filter((plan) => plan.patientId === patient.id && isApprovedPlan(plan.status))
  const selectedPlan = plans.find(({ id }) => id === planId)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sign && !signature) {
      setError('Desenhe a assinatura ou desmarque a opção de assinar agora.')
      return
    }
    const data = new FormData(event.currentTarget)
    const days = type === 'atestado' ? formText(data, 'days') : ''
    const cid = type === 'atestado' ? formText(data, 'cid') : ''
    const result = store.createDocument({
      type, patientId: patient.id, dentistId: formText(data, 'dentist'), content: content.trim(),
      ...(days && { daysOff: Number(days) }), ...(cid && { cid }),
      ...(sign && signature && { signatureDataUrl: signature, signedAt: new Date().toISOString() }),
    })
    if (result.ok) onSaved(result.data)
    else setError(result.error)
  }

  return <PatientDialog title="Emitir documento" wide onClose={onClose}>
    <form onSubmit={submit}>
      <Report error={error} />
      <div className="form-grid">
        <Field label="Tipo de documento"><select value={type} onChange={(event) => setType(event.target.value as ClinicalDocument['type'])}>
          {Object.entries(documentTypes).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select></Field>
        <Field label="Dentista responsável"><select name="dentist" required defaultValue={source?.items[0]?.dentistId ?? ''}>
          <DentistOptions dentists={store.state.dentists} /></select></Field>
        {type === 'atestado' && <>
          <Field label="Dias de afastamento"><input name="days" className="numeric" type="number" min="1" /></Field>
          <Field label="CID (opcional)"><input name="cid" className="numeric" /></Field>
        </>}
        {type === 'contrato' && <div className="document-plan-choice wide">
          <Field label="Plano aprovado"><select value={planId} onChange={(event) => setPlanId(event.target.value)}>
            <option value="">Selecione para preencher o texto</option>{plans.map((plan) => <option value={plan.id} key={plan.id}>{plan.title}</option>)}
          </select></Field>
          <button type="button" className="button secondary" disabled={!selectedPlan} onClick={() => {
            if (selectedPlan && (!content.trim() || window.confirm('Substituir o texto pelo modelo do plano selecionado?'))) setContent(contractText(selectedPlan))
          }}>Preencher com o plano</button>
        </div>}
        <Field label="Conteúdo do documento" wide><textarea value={content} required rows={9} onChange={(event) => setContent(event.target.value)} /></Field>
      </div>
      <label className="check-pill document-sign-toggle"><input type="checkbox" checked={sign} onChange={(event) => {
        setSign(event.target.checked)
        if (!event.target.checked) setSignature(null)
      }} /> Adicionar assinatura agora</label>
      {sign && <SignatureCanvas onChange={setSignature} />}
      <DialogActions onClose={onClose} label="Emitir documento" />
    </form>
  </PatientDialog>
}

function DocumentSheet({ clinic, patient, document, dentist, printing = false }: {
  clinic: DentalState['clinic']; patient: Patient; document: ClinicalDocument; dentist: Dentist | undefined; printing?: boolean
}) {
  return <article className={'document-sheet' + (printing ? ' clinical-print-sheet' : '')}>
    <header><strong>{clinic.name}</strong><p>{clinic.address}</p>
      <p className="numeric">{[clinic.cnpj && 'CNPJ ' + clinic.cnpj, clinic.phone].filter(Boolean).join(' · ')}</p>
      {clinic.email && <p>{clinic.email}</p>}
    </header>
    <h2>{documentTypes[document.type]}</h2>
    <dl className="document-patient-details">
      <div><dt>Paciente</dt><dd>{patient.name}</dd></div>
      <div><dt>CPF</dt><dd className="numeric">{patient.cpf}</dd></div>
      <div><dt>Emissão</dt><dd className="numeric">{formatDateBR(document.createdAt)}</dd></div>
      {document.type === 'atestado' && document.daysOff !== undefined &&
        <div><dt>Afastamento</dt><dd><span className="numeric">{document.daysOff}</span> {document.daysOff === 1 ? 'dia' : 'dias'}</dd></div>}
      {document.type === 'atestado' && document.cid && <div><dt>CID</dt><dd className="numeric">{document.cid}</dd></div>}
    </dl>
    <div className="document-content preserve-lines">{document.content}</div>
    <footer className="document-signature">
      {document.signatureDataUrl && <img src={document.signatureDataUrl} alt="Assinatura manuscrita registrada" />}
      <div className="signature-line" />
      <strong>{dentist?.name ?? 'Dentista responsável'}</strong>
      {dentist?.cro && <p className="numeric">{dentist.cro}</p>}
      {document.signedAt && <p>Assinado em <time className="numeric" dateTime={document.signedAt}>{formatDateBR(document.signedAt)}</time></p>}
    </footer>
  </article>
}

export function DocumentsTab({ patient, store, readOnly, contractPlanId, onContractOpened }: ClinicalTabProps & {
  contractPlanId: string | undefined; onContractOpened: () => void
}) {
  const [issuing, setIssuing] = useState(!readOnly && !!contractPlanId)
  const [previewId, setPreviewId] = useState<string>()
  const [signing, setSigning] = useState(false)
  const [signature, setSignature] = useState<string | null>(null)
  const [error, setError] = useState('')
  const items = store.state.documents.filter(({ patientId }) => patientId === patient.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const preview = items.find(({ id }) => id === previewId)
  const source = store.state.treatmentPlans.find((plan) => plan.id === contractPlanId && plan.patientId === patient.id && isApprovedPlan(plan.status))
  const dentist = store.state.dentists.find(({ id }) => id === preview?.dentistId)

  function closeIssue() { setIssuing(false); onContractOpened() }

  function saveSignature(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!preview || !signature) { setError('Desenhe a assinatura antes de salvar.'); return }
    const result = store.signDocument(preview.id, signature)
    setError(result.ok ? '' : result.error)
    if (result.ok) { setSigning(false); setSignature(null) }
  }

  async function print() {
    const image = window.document.querySelector<HTMLImageElement>('.clinical-print-sheet img')
    if (image) await image.decode().catch(() => undefined)
    await window.document.fonts.ready
    window.print()
  }

  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Documentos clínicos</h2><p>Emissões, contratos e termos do paciente.</p></div>
      {!readOnly && <button type="button" className="button primary" onClick={() => setIssuing(true)}><FilePlus2 size={17} /> Emitir documento</button>}</div>
    {(!signing || readOnly) && <Report error={error} />}
    {!items.length && <p className="empty-copy">Nenhum documento emitido para este paciente.</p>}
    <div className="document-list">{items.map((item) => <button className="document-list-item" type="button" key={item.id}
      aria-pressed={previewId === item.id} onClick={() => { setPreviewId(item.id); setError('') }}>
      <span className="metric-icon tone-blue"><FileText size={17} /></span><span><strong>{documentTypes[item.type]}</strong>
        <small><time className="numeric" dateTime={item.createdAt}>{formatDateBR(item.createdAt)}</time>
          {item.signatureDataUrl ? ' · Assinado' : ' · Sem assinatura'}</small></span>
      <span className="text-button">Visualizar</span>
    </button>)}</div>
    {preview && <div className="document-preview">
      <div className="section-head"><h3>Prévia A4</h3><div className="inline-actions">
        {!readOnly && !preview.signatureDataUrl && <button type="button" className="button secondary" onClick={() => {
          setSignature(null); setError(''); setSigning(true)
        }}><PenLine size={16} /> Assinar</button>}
        <button type="button" className="button primary" onClick={() => { void print() }}><Printer size={16} /> Imprimir / Salvar PDF</button>
      </div></div>
      <DocumentSheet clinic={store.state.clinic} patient={patient} document={preview} dentist={dentist} />
      {createPortal(<DocumentSheet clinic={store.state.clinic} patient={patient} document={preview} dentist={dentist} printing />, window.document.body)}
    </div>}
    {issuing && !readOnly && <DocumentForm patient={patient} store={store} source={source} onClose={closeIssue}
      onSaved={(document) => { setPreviewId(document.id); closeIssue() }} />}
    {signing && !readOnly && preview && <PatientDialog title="Assinar documento" onClose={() => { setSigning(false); setError('') }}>
      <form onSubmit={saveSignature}><Report error={error} />
        <SignatureCanvas onChange={setSignature} />
        <DialogActions label="Salvar assinatura" onClose={() => { setSigning(false); setError('') }} />
      </form>
    </PatientDialog>}
  </section>
}
