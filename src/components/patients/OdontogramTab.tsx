import { Eraser } from 'lucide-react'
import { useState } from 'react'
import { TOOTH_CONDITIONS, TOOTH_FACES } from '../../types/dental'
import type { ToothCondition, ToothFace, ToothRecord } from '../../types/dental'
import { Field, Report } from './patientUI'
import type { ClinicalTabProps } from './patientUI'

const rows = [
  { name: 'Arcada superior', teeth: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28] },
  { name: 'Arcada inferior', teeth: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38] },
]

const conditions: Record<ToothCondition, { label: string; fill: string; stroke: string }> = {
  saudavel: { label: 'Saudável', fill: '#e5f5eb', stroke: '#298060' },
  carie: { label: 'Cárie', fill: '#ffd4da', stroke: '#b53850' },
  restauracao: { label: 'Restauração', fill: '#cde5ff', stroke: '#3063a6' },
  canal: { label: 'Canal', fill: '#fce9b9', stroke: '#8f5e1c' },
  extracao: { label: 'Extração', fill: '#ffe5e9', stroke: '#b92d42' },
  implante: { label: 'Implante', fill: '#d6eeea', stroke: '#237c73' },
  coroa: { label: 'Coroa', fill: '#ece2fc', stroke: '#7043a7' },
  ausente: { label: 'Ausente', fill: '#eff2f6', stroke: '#68768a' },
}
const facePaths = [
  'M5 5H43L33 15H15Z', 'M43 5V43L33 33V15Z', 'M43 43H5L15 33H33Z',
  'M5 43V5L15 15V33Z', 'M15 15H33V33H15Z',
]

function WholeMark({ condition }: { condition: ToothCondition }) {
  const { stroke } = conditions[condition]
  const path = condition === 'ausente' || condition === 'extracao' ? 'M9 9L39 39M39 9L9 39' :
    condition === 'implante' ? 'M15 13H33M19 17L21 35H27L29 17M20 22H28M20 27H28M21 31H27' :
    condition === 'canal' ? 'M17 12L24 22L31 12M24 22V35' : ''
  return <g pointerEvents="none" fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    {path && <path d={path} />}
    {condition === 'coroa' && <rect x="2.5" y="2.5" width="43" height="43" rx="6" strokeWidth="3" />}
  </g>
}

function Tooth({ number, record, lower, left, selected, wholeMode, onSelect, onApply }: {
  number: number; record?: ToothRecord | undefined; lower: boolean; left: boolean; selected: boolean; wholeMode: boolean
  onSelect: () => void; onApply: (face?: ToothFace) => void
}) {
  const vertical: [ToothFace, ToothFace] = lower ? ['lingual', 'vestibular'] : ['vestibular', 'lingual']
  const horizontal: [ToothFace, ToothFace] = left ? ['mesial', 'distal'] : ['distal', 'mesial']
  const faces: ToothFace[] = [vertical[0], horizontal[0], vertical[1], horizontal[1], 'oclusal']
  const whole = record?.wholeCondition
  return <div className={'tooth-cell' + (selected ? ' tooth-selected' : '')}>
    <button type="button" className="numeric tooth-select" aria-pressed={selected} onClick={onSelect} aria-label={'Detalhes do dente ' + number}>{number}</button>
    <svg viewBox="0 0 48 48" className="tooth-svg" role="group" aria-label={'Dente ' + number}>
      {faces.map((face, index) => {
        const condition = record?.faces[face]
        const tone = condition ? conditions[condition] : whole ? conditions[whole] : undefined
        const activate = () => onApply(wholeMode ? undefined : face)
        return <path key={face} d={facePaths[index]} fill={tone?.fill ?? '#fff'} stroke={condition ? tone?.stroke : '#9eb0c4'}
          role={wholeMode ? undefined : 'button'} tabIndex={wholeMode ? undefined : 0}
          aria-label={wholeMode ? undefined : number + ', ' + face + (condition ? ', ' + conditions[condition].label : '')}
          onClick={!wholeMode ? activate : undefined}
          onKeyDown={!wholeMode ? (event) => {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate() }
          } : undefined}><title>{number} · {face}{condition ? ' · ' + conditions[condition].label : ''}</title></path>
      })}
      {whole && <WholeMark condition={whole} />}
      {wholeMode && <rect className="whole-target" x="3" y="3" width="42" height="42" fill="transparent" tabIndex={0} role="button"
        aria-label={'Aplicar ao dente ' + number} onClick={() => onApply()} onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onApply() }
        }} />}
    </svg>
  </div>
}

function ToothDetails({ record, readOnly, onSave, onClear }: {
  record: ToothRecord; readOnly: boolean; onSave: (notes: string) => void; onClear: () => boolean
}) {
  const [notes, setNotes] = useState(record.notes ?? '')
  return <div className="tooth-detail">
    <div><h3>Dente <span className="numeric">{record.number}</span></h3>
      <dl className="tooth-details-list"><div><dt>Dente inteiro</dt><dd>{record.wholeCondition ? conditions[record.wholeCondition].label : 'Sem marcação'}</dd></div>
        {TOOTH_FACES.map((face) => {
          const condition = record.faces[face]
          return <div key={face}><dt>{face}</dt><dd>{condition ? conditions[condition].label : 'Sem marcação'}</dd></div>
        })}
      </dl>
    </div>
    <form onSubmit={(event) => { event.preventDefault(); onSave(notes) }}>
      <Field label="Observações do dente"><textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} readOnly={readOnly} /></Field>
      {!readOnly && <div className="clinical-actions"><button type="submit" className="button secondary">Salvar observações</button>
        <button type="button" className="button danger" onClick={() => {
          if (window.confirm('Limpar todas as marcações e observações deste dente?') && onClear()) setNotes('')
        }}><Eraser size={15} /> Limpar dente</button></div>}
    </form>
  </div>
}

export function OdontogramTab({ patient, store, readOnly }: ClinicalTabProps) {
  const [selected, setSelected] = useState(11)
  const [condition, setCondition] = useState<ToothCondition | ''>('carie')
  const [mode, setMode] = useState('face')
  const [error, setError] = useState('')
  const record = patient.odontogram[selected] ?? { number: selected, faces: {} }

  function apply(number: number, face?: ToothFace) {
    setSelected(number)
    if (readOnly) return
    const result = store.updateOdontogram(patient.id, number, condition || null, face)
    setError(result.ok ? '' : result.error)
  }

  function details(notes: string, clear = false) {
    const result = store.updateToothDetails(patient.id, selected, notes, clear)
    setError(result.ok ? '' : result.error)
    return result.ok
  }

  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Odontograma</h2><p>Dentição permanente · padrão FDI</p></div></div>
    {!readOnly && <div className="odont-toolbar">
      <Field label="Condição"><select value={condition} onChange={(event) => setCondition(event.target.value as ToothCondition | '')}>
        <option value="">Limpar marcação</option>
        {TOOTH_CONDITIONS.map((item) => <option value={item} key={item}>{conditions[item].label}</option>)}
      </select></Field>
      <div className="segmented" aria-label="Modo de aplicação">
        <button type="button" aria-pressed={mode === 'face'} onClick={() => setMode('face')}>Por face</button>
        <button type="button" aria-pressed={mode === 'whole'} onClick={() => setMode('whole')}>Dente inteiro</button>
      </div>
    </div>}
    <Report error={error} />
    <div className="odont-scroll">{rows.map(({ name, teeth }, row) => <div className="odont-row" key={name}>
      <h3>{name}</h3>
      <div className="odont-arch">{teeth.map((number, index) => <Tooth key={number} number={number}
        record={patient.odontogram[number]} lower={row === 1} left={index < 8} selected={selected === number}
        wholeMode={mode === 'whole' && !readOnly} onSelect={() => setSelected(number)} onApply={(face) => apply(number, face)} />)}</div>
    </div>)}</div>
    <div className="odont-legend" aria-label="Legenda de condições">{TOOTH_CONDITIONS.map((item) =>
      <span key={item}><i style={{ background: conditions[item].fill, borderColor: conditions[item].stroke }} />{conditions[item].label}</span>,
    )}</div>
    <ToothDetails key={selected} record={record} readOnly={readOnly} onSave={(notes) => details(notes)} onClear={() => details('', true)} />
  </section>
}
