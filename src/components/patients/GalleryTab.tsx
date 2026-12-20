import { Columns2, ImagePlus, Trash2, ZoomIn } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, PointerEvent } from 'react'
import type { PatientAttachment } from '../../types/dental'
import { formatDateBR, localDateISO } from '../../utils/format'
import { Field, PatientDialog, Report, formText } from './patientUI'
import type { ClinicalTabProps } from './patientUI'

const categories: Record<PatientAttachment['category'], string> = {
  radiografia: 'Radiografia', foto_intraoral: 'Foto intraoral', antes: 'Antes', depois: 'Depois', exame: 'Exame',
}
const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const maxFileSize = 1024 * 1024

function readAsImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Formato de imagem inválido.'))
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
    reader.readAsDataURL(file)
  })
}

function CompareImages({ images }: { images: PatientAttachment[] }) {
  const first = images.find(({ category }) => category === 'antes') ?? images[0]
  const second = images.find(({ category, id }) => category === 'depois' && id !== first?.id) ??
    images.find(({ id }) => id !== first?.id)
  const [before, setBefore] = useState(first?.id ?? '')
  const [after, setAfter] = useState(second?.id ?? '')
  const [position, setPosition] = useState(50)
  const left = images.find(({ id }) => id === before)
  const right = images.find(({ id }) => id === after)
  const options = (excluded: string) => images.filter(({ id }) => id !== excluded).map((image) =>
    <option value={image.id} key={image.id}>{categories[image.category]} · {image.title}</option>,
  )
  function move(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    setPosition(Math.round(Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100))))
  }
  return <div className="clinical-flow">
    <div className="form-grid">
      <Field label="Antes"><select value={left?.id ?? ''} onChange={(event) => setBefore(event.target.value)}><option value="">Selecione</option>{options(after)}</select></Field>
      <Field label="Depois"><select value={right?.id ?? ''} onChange={(event) => setAfter(event.target.value)}><option value="">Selecione</option>{options(before)}</select></Field>
    </div>
    {left && right ? <>
      <div className="compare-images" onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        move(event)
      }} onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event) }}>
        <img src={right.dataUrl} alt={'Depois: ' + right.title} draggable={false} />
        <img src={left.dataUrl} alt={'Antes: ' + left.title} draggable={false} style={{ clipPath: 'inset(0 ' + (100 - position) + '% 0 0)' }} />
        <span className="compare-divider" aria-hidden="true" style={{ left: position + '%' }}><Columns2 size={17} /></span>
      </div>
      <label className="compare-range"><span>Antes</span><input type="range" min="0" max="100" value={position} aria-label="Sobreposição antes e depois"
        onChange={(event) => setPosition(Number(event.target.value))} /><span>Depois</span></label>
    </> : <p className="empty-copy">Selecione duas imagens para comparar.</p>}
  </div>
}

export function GalleryTab({ patient, store, readOnly }: ClinicalTabProps) {
  const [category, setCategory] = useState('')
  const [lightbox, setLightbox] = useState<string>()
  const [uploading, setUploading] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [compare, setCompare] = useState(false)
  const [error, setError] = useState('')
  const all = [...patient.attachments].sort((a, b) => b.dateISO.localeCompare(a.dateISO))
  const images = all.filter((attachment) => !category || attachment.category === category)
  const selected = all.find(({ id }) => id === lightbox)

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get('file')
    if (!(file instanceof File) || !file.size || !acceptedTypes.includes(file.type) || file.size > maxFileSize) {
      setError('Escolha uma imagem PNG, JPEG, WebP ou GIF de até 1 MB.')
      return
    }
    setUploading(true)
    setError('')
    try {
      const dataUrl = await readAsImage(file)
      const image = new Image()
      image.src = dataUrl
      await image.decode()
      const result = store.saveAttachment(patient.id, {
        title: formText(data, 'title') || file.name, dateISO: formText(data, 'date'),
        category: formText(data, 'category') as PatientAttachment['category'], dataUrl,
      })
      if (result.ok) { form.reset(); setShowUpload(false) }
      else setError(result.error)
    } catch {
      setError('Não foi possível abrir o arquivo como imagem.')
    } finally { setUploading(false) }
  }

  function remove(attachment: PatientAttachment) {
    if (!window.confirm('Excluir a imagem “' + attachment.title + '” do prontuário?')) return
    const result = store.deleteAttachment(patient.id, attachment.id)
    setError(result.ok ? '' : result.error)
    if (result.ok && lightbox === attachment.id) setLightbox(undefined)
  }

  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Galeria de exames</h2><p>Radiografias, fotografias e exames do paciente.</p></div>
      <div className="inline-actions"><button type="button" className="button secondary" disabled={all.length < 2} aria-pressed={compare}
        onClick={() => setCompare(!compare)}><Columns2 size={16} /> {compare ? 'Voltar à galeria' : 'Comparar antes e depois'}</button>
        <button type="button" className="button primary" aria-expanded={showUpload} onClick={() => setShowUpload(!showUpload)}><ImagePlus size={16} /> Anexar imagem</button></div>
    </div>
    <Report error={error} />
    {showUpload && <form className="clinical-subpanel gallery-upload" onSubmit={upload}>
      <div className="form-grid">
        <Field label="Arquivo de imagem" wide><input name="file" type="file" accept={acceptedTypes.join(',')} required /><small>PNG, JPEG, WebP ou GIF · até 1 MB por imagem</small></Field>
        <Field label="Título"><input name="title" /></Field>
        <Field label="Categoria"><select name="category" defaultValue="exame">
          {Object.entries(categories).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select></Field>
        <Field label="Data do exame"><input name="date" type="date" className="numeric" defaultValue={localDateISO(new Date())} required /></Field>
      </div>
      <div className="clinical-actions"><button type="submit" className="button primary" disabled={uploading}>{uploading ? 'Anexando…' : 'Salvar imagem'}</button></div>
    </form>}
    {compare && all.length >= 2 ? <CompareImages images={all} /> : <>
      <label className="gallery-filter"><span>Categoria</span><select className="compact-field" value={category} onChange={(event) => setCategory(event.target.value)}>
        <option value="">Todas as categorias</option>
        {Object.entries(categories).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select></label>
      {!images.length && <p className="empty-copy">Nenhuma imagem nesta categoria.</p>}
      <div className="gallery-grid">{images.map((attachment) => <article className="gallery-item" key={attachment.id}>
        <button type="button" className="gallery-thumbnail" onClick={() => setLightbox(attachment.id)} aria-label={'Ampliar ' + attachment.title}>
          <img src={attachment.dataUrl} alt={attachment.title} loading="lazy" /><span><ZoomIn size={17} /></span></button>
        <div className="gallery-caption"><div><strong>{attachment.title}</strong>
          <small>{categories[attachment.category]} · <time className="numeric">{formatDateBR(attachment.dateISO)}</time></small></div>
          {!readOnly && <button type="button" className="icon-button" aria-label={'Excluir ' + attachment.title} onClick={() => remove(attachment)}><Trash2 size={15} /></button>}</div>
      </article>)}</div>
    </>}
    {selected && <PatientDialog title={selected.title} wide onClose={() => setLightbox(undefined)}>
      <img className="gallery-lightbox" src={selected.dataUrl} alt={selected.title} />
      <p className="clinical-stamp">{categories[selected.category]} · {formatDateBR(selected.dateISO)}</p>
    </PatientDialog>}
  </section>
}
