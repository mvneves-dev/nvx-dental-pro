import { MapPin, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import type { HofRecord } from '../../types/dental'
import { formatDateBR, localDateISO } from '../../utils/format'
import { DentistOptions, Field, Report, formText } from './patientUI'
import type { ClinicalTabProps } from './patientUI'

const zones = ['Glabela', 'Testa', 'Pés de Galinha', 'Malar', 'Sulco Nasogeniano', 'Lábios', 'Mento', 'Mandíbula', 'Outro']
const products = ['Toxina Botulínica', 'Ácido Hialurônico', 'Bioestimulador', 'Fios de PDO']
const width = 240
const height = 300
const face = 'M120 38C79 38 56 63 52 101C47 101 44 110 47 124L51 145C53 153 58 158 63 159C69 179 79 198 91 211Q120 241 149 211C161 198 171 179 177 159C182 158 187 153 189 145L193 124C196 110 193 101 188 101C184 63 161 38 120 38Z'
type Point = Pick<HofRecord, 'x' | 'y'>

function FaceDiagram({ marks, active, pending, readOnly, onPoint, onSelect }: {
  marks: HofRecord[]; active: string | undefined; pending: Point | undefined; readOnly: boolean
  onPoint: (point: Point) => void; onSelect: (id: string) => void
}) {
  function plot(event: MouseEvent<SVGPathElement>) {
    const transform = event.currentTarget.ownerSVGElement?.getScreenCTM()
    if (!transform || readOnly) return
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse())
    onPoint({ x: Math.round(point.x / width * 1000) / 10, y: Math.round(point.y / height * 1000) / 10 })
  }
  return <svg viewBox={'0 0 ' + width + ' ' + height} className="hof-diagram" role="group" aria-label="Diagrama frontal do rosto">
    <path d="M92 210v17q-5 12-42 23l-28 12M148 210v17q5 12 42 23l28 12" className="hof-line" />
    <path d={face} className={'hof-face' + (readOnly ? '' : ' hof-face-active')} onClick={plot} />
    <g className="hof-line" pointerEvents="none">
      <path d="M52 103c6-36 34-54 68-53s62 17 68 53M60 108q3 27 7 34m113-34q-3 27-7 34" />
      <path d="M71 111q17-12 34-1m30 0q17-11 34 1M73 123q17-11 32 1q-16 11-32-1m62 1q15-12 32-1q-16 12-32 1" />
      <path d="M116 121q-2 16-9 26q-4 11 4 11q9 6 18 0q8 0 4-11q-7-10-9-26M102 181q12-11 18-7q6-4 18 7q-18 19-36 0m1 0h34M104 204q16 7 32 0" />
      <circle cx="89" cy="122" r="4" /><circle cx="151" cy="122" r="4" />
    </g>
    {pending && <circle cx={pending.x * width / 100} cy={pending.y * height / 100} r="7" className="hof-pending" pointerEvents="none" />}
    {marks.map((record, index) => <g key={record.id} role="button" tabIndex={0} aria-label={'Aplicação ' + (index + 1) + ', ' + record.zone}
      aria-pressed={active === record.id} className={'hof-pin' + (active === record.id ? ' hof-pin-active' : '')}
      transform={'translate(' + record.x * width / 100 + ' ' + record.y * height / 100 + ')'}
      onClick={() => onSelect(record.id)} onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(record.id) }
      }}><circle r="10" /><text textAnchor="middle" dominantBaseline="central">{index + 1}</text></g>)}
  </svg>
}

export function HofTab({ patient, store, readOnly }: ClinicalTabProps) {
  const [active, setActive] = useState<string>()
  const [draftPoint, setDraftPoint] = useState<Point>()
  const [error, setError] = useState('')
  const record = patient.hofRecords.find(({ id }) => id === active)
  const point = draftPoint ?? record
  const today = localDateISO(new Date())

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const result = store.saveHofRecord(patient.id, {
      x: Number(data.get('x')), y: Number(data.get('y')), zone: formText(data, 'zone'),
      product: formText(data, 'product'), units: formText(data, 'units'), dateISO: formText(data, 'date'),
      dentistId: formText(data, 'dentist'), notes: formText(data, 'notes'),
    }, record?.id)
    setError(result.ok ? '' : result.error)
    if (result.ok) {
      setActive(record?.id ?? result.data.hofRecords.at(-1)?.id)
      setDraftPoint(undefined)
    }
  }

  function remove() {
    if (!record || !window.confirm('Excluir esta aplicação do faceograma?')) return
    const result = store.deleteHofRecord(patient.id, record.id)
    setError(result.ok ? '' : result.error)
    if (result.ok) setActive(undefined)
  }

  function select(id: string) { setActive(id); setDraftPoint(undefined); setError('') }

  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Faceograma HOF</h2><p>{readOnly ? 'Aplicações registradas no prontuário.' : 'Clique no rosto para posicionar uma aplicação ou selecione um registro.'}</p></div></div>
    <Report error={error} />
    <div className="clinical-split hof-layout">
      <div className="hof-figure"><FaceDiagram marks={patient.hofRecords} active={active} pending={draftPoint} readOnly={readOnly}
        onPoint={(position) => { setActive(undefined); setDraftPoint(position) }} onSelect={select} /></div>
      <div className="clinical-flow">
        <div className="section-head"><h3>Aplicações registradas</h3>
          {!readOnly && <button type="button" className="text-button" onClick={() => { setDraftPoint(undefined); setActive(undefined); setError('') }}>
            <Plus size={15} /> Nova aplicação</button>}</div>
        <div className="hof-records">{patient.hofRecords.map((item, index) => <button type="button" key={item.id} onClick={() => select(item.id)}
          aria-pressed={active === item.id}><span className="numeric">{index + 1}</span><div><strong>{item.zone}</strong><small>{item.product} · {item.units}</small></div>
          <time className="numeric">{formatDateBR(item.dateISO)}</time></button>)}</div>
        {!patient.hofRecords.length && <p className="empty-copy">Nenhuma aplicação registrada.</p>}
        {readOnly && record && <div className="reading-detail"><strong>{record.zone}</strong>
          <p>{store.state.dentists.find(({ id }) => id === record.dentistId)?.name} · {formatDateBR(record.dateISO)}</p>
          {record.notes && <p>{record.notes}</p>}</div>}
        {!readOnly && <form key={record?.id ?? 'new'} onSubmit={submit} className="clinical-subpanel">
          <h3><MapPin size={16} /> {record ? 'Editar aplicação' : 'Registrar aplicação'}</h3>
          <div className="form-grid">
            <Field label="Região"><select name="zone" defaultValue={record?.zone ?? ''} required><option value="" disabled>Selecione</option>
              {record && !zones.includes(record.zone) && <option>{record.zone}</option>}
              {zones.map((zone) => <option key={zone}>{zone}</option>)}</select></Field>
            <Field label="Produto"><select name="product" defaultValue={record?.product ?? ''} required><option value="" disabled>Selecione</option>
              {record && !products.includes(record.product) && <option>{record.product}</option>}
              {products.map((product) => <option key={product}>{product}</option>)}</select></Field>
            <Field label="Unidades ou volume"><input name="units" defaultValue={record?.units} required /></Field>
            <Field label="Data"><input name="date" type="date" className="numeric" defaultValue={record?.dateISO.slice(0, 10) ?? today} required /></Field>
            <Field label="Dentista" wide><select name="dentist" defaultValue={record?.dentistId ?? ''} required><DentistOptions dentists={store.state.dentists} /></select></Field>
            <Field label="Posição horizontal (%)"><input key={'x-' + point?.x} name="x" type="number" className="numeric" min="0" max="100" step="0.1" defaultValue={point ? Math.round(point.x * 10) / 10 : undefined} required /></Field>
            <Field label="Posição vertical (%)"><input key={'y-' + point?.y} name="y" type="number" className="numeric" min="0" max="100" step="0.1" defaultValue={point ? Math.round(point.y * 10) / 10 : undefined} required /></Field>
            <Field label="Observações" wide><textarea name="notes" rows={2} defaultValue={record?.notes} /></Field>
          </div>
          <div className="clinical-actions"><button className="button primary" type="submit">Salvar aplicação</button>
            {record && <button type="button" className="button danger" onClick={remove}><Trash2 size={15} /> Excluir</button>}</div>
        </form>}
      </div>
    </div>
  </section>
}
