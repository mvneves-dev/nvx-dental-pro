import { useState } from 'react'
import type { Context } from '../PatientFormDrawer'
import { templates } from '../../../data/clinicalCatalog'
import { formatDateBR } from '../../../utils/dentalEngine'
import { keys, normalize } from '../../agenda/config'
import { DeleteButton } from '../../ui/SlideOverDrawer'
export function ClinicalNotesTab({ g, p }: Context) {
  const [title, set] = useState(''),
    [description, write] = useState(''),
    [query, search] = useState(''),
    [tooth, filter] = useState(''),
    [ask, confirm] = useState('')
  const rows = g.s.clinicalNotes
    .filter(
      (n) =>
        n.patientId === p.id &&
        normalize(n.title + ' ' + n.description).includes(normalize(query)) &&
        (!tooth || n.toothNumbers?.includes(Number(tooth))),
    )
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
  return (
    <>
      {g.s.activeRole !== 'reception' && (
        <form
          className="surface space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget),
              toothNumbers = String(data.get('teeth'))
                .split(/[ ,;]+/)
                .filter(Boolean)
                .map(Number)
            if (
              g.toast.report(
                g.store.addClinicalNote({
                  title,
                  description,
                  toothNumbers,
                  dentistId: String(data.get('dentist') ?? g.s.activeDentistId),
                  patientId: p.id,
                  date: g.today,
                }),
                'Evolução registrada.',
              )
            ) {
              set('')
              write('')
              e.currentTarget.reset()
            }
          }}
        >
          <div className="bar">
            {keys(templates).map((k) => (
              <button
                className="btn"
                key={k}
                type="button"
                onClick={() => {
                  set(k)
                  write(templates[k])
                }}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="bar">
            <input
              className="flex-1"
              required
              placeholder="Título"
              value={title}
              onChange={(e) => set(e.target.value)}
            />
            <select name="dentist" disabled={!g.office}>
              {g.dentists.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input name="teeth" placeholder="Dentes FDI, ex. 16, 17" />
          </div>
          <textarea
            required
            className="h-28! w-full py-2!"
            placeholder="Descrição clínica"
            value={description}
            onChange={(e) => write(e.target.value)}
          />
          <button className="btn primary">Registrar evolução</button>
        </form>
      )}
      <div className="bar">
        <input placeholder="Buscar evoluções" onChange={(e) => search(e.target.value)} />
        <input placeholder="Filtrar por dente" onChange={(e) => filter(e.target.value)} />
      </div>
      {rows.map((n) => {
        const d = g.dentist(n.dentistId)
        return (
          <article className="surface border-l-2 border-l-zinc-400 p-4" key={n.id}>
            <div className="bar">
              <span className="font-mono">{formatDateBR(n.date)}</span>
              <b>{n.title}</b>
              {n.toothNumbers?.map((x, i) => (
                <span key={i} className="count">
                  {x}
                </span>
              ))}
              <small>
                {d?.name} · {d?.cro}
              </small>
              {(g.admin || (!g.office && n.dentistId === g.s.activeDentistId)) && (
                <DeleteButton
                  confirming={ask === n.id}
                  onAsk={(x) => confirm(x ? n.id : '')}
                  onDelete={() => g.toast.report(g.store.deleteClinicalNote(n.id), 'Evolução excluída.')}
                />
              )}
            </div>
            <p className="mt-2 whitespace-pre-wrap">{n.description}</p>
          </article>
        )
      })}
      {!rows.length && <p className="empty">Nenhuma evolução encontrada.</p>}
    </>
  )
}
