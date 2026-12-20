import { Mic, Search, Square, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { FDI_PERMANENT_TEETH } from '../../types/dental'
import { foldText } from '../../utils/clinic'
import { formatDateBR } from '../../utils/format'
import { DentistOptions, Field, Report, formText } from './patientUI'
import type { ClinicalTabProps } from './patientUI'

interface SpeechResult { isFinal: boolean; [index: number]: { transcript: string } | undefined }
interface SpeechResultEvent { resultIndex: number; results: ArrayLike<SpeechResult> }
interface BrowserRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => BrowserRecognition
  webkitSpeechRecognition?: new () => BrowserRecognition
}
const permanentTeeth: ReadonlySet<number> = new Set(FDI_PERMANENT_TEETH)

export function EvolutionsTab({ patient, store, readOnly }: ClinicalTabProps) {
  const [query, setQuery] = useState('')
  const [description, setDescription] = useState('')
  const [recording, setRecording] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [speechNotice, setSpeechNotice] = useState('')
  const [error, setError] = useState('')
  const recognition = useRef<BrowserRecognition | null>(null)
  const browser = typeof window === 'undefined' ? undefined : window as SpeechWindow
  const Recognition = browser?.SpeechRecognition ?? browser?.webkitSpeechRecognition

  useEffect(() => {
    if (readOnly) { setRecording(false); setStopping(false) }
    return () => {
      const instance = recognition.current
      if (!instance) return
      instance.onresult = null
      instance.onerror = null
      instance.onend = null
      instance.abort()
      recognition.current = null
    }
  }, [readOnly])

  function dictate() {
    if (readOnly || !Recognition) return
    if (recognition.current) {
      setStopping(true)
      recognition.current.stop()
      return
    }
    const instance = new Recognition()
    instance.lang = 'pt-BR'
    instance.continuous = true
    instance.interimResults = false
    instance.onresult = ({ resultIndex, results }) => {
      const phrases: string[] = []
      for (let index = resultIndex; index < results.length; index++) {
        const result = results[index]
        const transcript = result?.[0]?.transcript.trim()
        if (result?.isFinal && transcript) phrases.push(transcript)
      }
      if (phrases.length) setDescription((previous) => [previous.trimEnd(), ...phrases].filter(Boolean).join(' '))
    }
    instance.onerror = ({ error: reason }) => {
      setSpeechNotice(reason === 'not-allowed' ? 'Acesso ao microfone indisponível. Continue digitando.' :
        reason === 'no-speech' ? 'Nenhuma fala detectada. Tente novamente ou digite a evolução.' :
        'Ditado indisponível no momento. Continue digitando.')
    }
    instance.onend = () => {
      if (recognition.current === instance) {
        recognition.current = null
        setRecording(false)
        setStopping(false)
      }
    }
    try {
      recognition.current = instance
      setSpeechNotice('')
      instance.start()
      setRecording(true)
    } catch {
      recognition.current = null
      setRecording(false)
      setSpeechNotice('Não foi possível iniciar o ditado. Continue digitando.')
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const text = formText(data, 'teeth')
    const tokens = text ? text.split(',').map((token) => token.trim()) : []
    const teeth = [...new Set(tokens.map(Number))]
    if (tokens.some((token) => !/^\d{2}$/.test(token)) || teeth.some((number) => !permanentTeeth.has(number))) {
      setError('Informe apenas números FDI de dentes permanentes, separados por vírgula.')
      return
    }
    const result = store.addClinicalNote(patient.id, {
      dentistId: formText(data, 'dentist'), title: formText(data, 'title'), description: description.trim(),
      ...(teeth.length > 0 && { teeth }),
    })
    setError(result.ok ? '' : result.error)
    if (result.ok) { form.reset(); setDescription('') }
  }

  const term = foldText(query.trim())
  const notes = [...patient.clinicalNotes].filter((note) =>
    foldText([note.title, note.description, note.teeth?.join(' '), store.state.dentists.find(({ id }) => id === note.dentistId)?.name].join(' ')).includes(term),
  ).sort((a, b) => b.dateISO.localeCompare(a.dateISO))

  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Evoluções clínicas</h2><p>Registros de atendimento em ordem cronológica.</p></div></div>
    <Report error={error} />
    {!readOnly && <form className="clinical-subpanel evolution-form" onSubmit={submit}>
      <h3>Nova evolução</h3>
      <div className="form-grid">
        <Field label="Título"><input name="title" required /></Field>
        <Field label="Dentista responsável"><select name="dentist" defaultValue="" required><DentistOptions dentists={store.state.dentists} /></select></Field>
        <Field label="Dentes envolvidos (FDI)" wide><input name="teeth" className="numeric" placeholder="16, 25, 36" /></Field>
        <Field label="Descrição" wide><textarea name="description" rows={4} required value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
      </div>
      <div className="clinical-actions">
        {Recognition ? <button type="button" className={'button secondary' + (recording ? ' recording' : '')} onClick={dictate} disabled={stopping}>
          {recording ? <Square size={14} /> : <Mic size={16} />}{stopping ? 'Finalizando ditado…' : recording ? 'Parar ditado' : 'Ditado por voz'}</button> : null}
        <button type="submit" className="button primary" disabled={recording}>Salvar evolução</button>
      </div>
      <p className="speech-note" role="status">{speechNotice || (recording ? 'Microfone ativo. Revise a descrição ao terminar.' :
        Recognition ? 'O navegador pode processar o áudio em um serviço de reconhecimento.' : 'Ditado indisponível neste navegador. O campo de descrição aceita digitação.')}</p>
    </form>}
    <div className="section-head timeline-heading"><h3>Histórico de atendimentos</h3>
      <label className="directory-search"><Search size={15} /><input aria-label="Buscar evoluções" placeholder="Buscar no histórico"
        value={query} onChange={(event) => setQuery(event.target.value)} /></label></div>
    {!notes.length && <p className="empty-copy">Nenhuma evolução encontrada.</p>}
    <ol className="clinical-timeline">{notes.map((note) => <li key={note.id}>
      <div className="section-head"><div><h3>{note.title}</h3><p><time className="numeric" dateTime={note.dateISO}>{formatDateBR(note.dateISO)}</time>
        {store.state.dentists.find(({ id }) => id === note.dentistId)?.name && ' · ' + store.state.dentists.find(({ id }) => id === note.dentistId)?.name}</p></div>
        {!readOnly && <button type="button" className="icon-button" aria-label={'Excluir evolução ' + note.title} onClick={() => {
          if (!window.confirm('Excluir esta evolução do prontuário?')) return
          const result = store.removeClinicalNote(patient.id, note.id)
          setError(result.ok ? '' : result.error)
        }}><Trash2 size={16} /></button>}</div>
      {note.teeth?.length ? <div className="clinical-chips">{note.teeth.map((tooth) => <span className="numeric" key={tooth}>{tooth}</span>)}</div> : null}
      <p className="preserve-lines">{note.description}</p>
    </li>)}</ol>
  </section>
}
