import { useState } from 'react'
import { Plus } from 'lucide-react'
import { arches, fdi, FDI_TOOTH_NAMES } from '../../../utils/dentalEngine'
import { keys } from '../../agenda/config'
import type { ToothConditionV2, ToothFaceV2 } from '../../../types/dentalFoundation'
import type { Context } from '../PatientFormDrawer'
import type { Target } from './PatientRecordView'
import { conditions, faces, ToothDiagram } from './ToothDiagram'
export function OdontogramTab({ g, p, quote }: Context & { quote: (t: Target) => void }) {
  const [n, select] = useState(16),
    [paint, mode] = useState(false),
    [color, set] = useState<ToothConditionV2>('carie'),
    [ask, confirm] = useState(false)
  const can = g.s.activeRole !== 'reception',
    records = g.s.odontograms[p.id] ?? [],
    get = (x: number) => records.find((t) => t.toothNumber === x),
    r = get(n),
    whole = r?.wholeTooth ?? 'saudavel'
  const altered = keys(faces).filter((f) => r?.faces[f] && r.faces[f] !== 'saudavel')
  function change(x: number, c: ToothConditionV2, f?: ToothFaceV2) {
    const result = f ? g.store.updateToothFace(p.id, x, f, c) : g.store.updateWholeTooth(p.id, x, c)
    if (!result.ok) g.toast.report(result, '')
  }
  const linked = g.s.treatmentPlans
    .filter((t) => t.patientId === p.id)
    .flatMap((t) => t.items.filter((i) => i.toothNumber === n).map((i) => t.code + ' · ' + i.procedureName))
  function picker(f?: ToothFaceV2) {
    return (
      <label key={f ?? 'all'}>
        {f ? f + ' · ' + faces[f] : 'Dente inteiro'}
        <select
          disabled={!can}
          value={f ? (r?.faces[f] ?? whole) : whole}
          onChange={(e) => {
            const c = keys(conditions).find((k) => k === e.target.value)
            if (c) change(n, c, f)
          }}
        >
          {keys(conditions).map((k) => (
            <option key={k} value={k}>
              {conditions[k][0]}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <>
      <section className="surface p-4">
        <div className="bar">
          {can ? (
            <div className="segments">
              <button aria-pressed={!paint} onClick={() => mode(false)}>
                Modo inspeção
              </button>
              <button aria-pressed={paint} onClick={() => mode(true)}>
                Pintura rápida
              </button>
            </div>
          ) : (
            <small>Recepção · somente leitura</small>
          )}
          <small>
            {paint
              ? 'Clique na face ou no número para pintar o dente inteiro.'
              : 'Selecione um dente para inspecionar as faces.'}
          </small>
        </div>
        <div className="bar mt-3">
          {keys(conditions).map((k) => (
            <button
              key={k}
              className="btn"
              disabled={!can}
              aria-pressed={paint && k === color}
              onClick={() => {
                set(k)
                mode(true)
              }}
            >
              <i className="size-2.5 rounded-sm border" style={{ background: conditions[k][1] }} />
              {conditions[k][0]}
              <span className="count">
                {
                  fdi.filter((x) => {
                    const t = get(x)
                    return k === 'saudavel'
                      ? keys(faces).every((f) => (t?.faces[f] ?? t?.wholeTooth ?? 'saudavel') === k)
                      : t?.wholeTooth === k || Object.values(t?.faces ?? {}).includes(k)
                  }).length
                }
              </span>
            </button>
          ))}
        </div>
        <div className="overflow-auto">
          <div className="mx-auto mt-4 min-w-[850px] max-w-[1080px] divide-y">
            {arches.map((arch, i) => (
              <div key={i} className="grid grid-cols-2 divide-x">
                {arch.map((group) => (
                  <div key={group[0]} className="p-3">
                    <div className="eyebrow mb-2 text-center">
                      {i ? 'Inferior' : 'Superior'} · Q{Math.floor(group[0]! / 10)}
                    </div>
                    <div className="flex justify-around">
                      {group.map((x) => (
                        <ToothDiagram
                          key={x}
                          n={x}
                          selected={x === n}
                          r={get(x)}
                          choose={(f) => {
                            select(x)
                            confirm(false)
                            if (can && paint) change(x, color, f)
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="surface space-y-3 p-4">
        <div className="bar">
          <b>
            Dente {n} — {FDI_TOOTH_NAMES[n]}
          </b>
          {can && (
            <button className="btn primary ml-auto" onClick={() => quote({ toothNumber: n, faces: altered })}>
              <Plus strokeWidth={1.75} />
              Enviar dente p/ orçamento
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-6">
          {picker()}
          {keys(faces).map(picker)}
        </div>
        <form
          key={n + (r?.updatedAt ?? '')}
          className="bar"
          onSubmit={(e) => {
            e.preventDefault()
            g.toast.report(
              g.store.upsertToothRecord(p.id, {
                toothNumber: n,
                wholeTooth: whole,
                faces: r?.faces ?? {},
                notes: String(new FormData(e.currentTarget).get('notes')),
              }),
              'Observação salva.',
            )
          }}
        >
          <input
            className="flex-1"
            readOnly={!can}
            placeholder="Observação clínica do dente"
            name="notes"
            defaultValue={r?.notes}
          />
          {can && (
            <>
              <button className="btn">Salvar observação</button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (ask) g.toast.report(g.store.resetTooth(p.id, n), 'Dente limpo.')
                  confirm(!ask)
                }}
              >
                {ask ? 'Confirmar limpeza' : 'Limpar dente'}
              </button>
            </>
          )}
        </form>
        <small>{linked.join(' · ') || 'Nenhum procedimento vinculado a este dente.'}</small>
      </section>
    </>
  )
}
