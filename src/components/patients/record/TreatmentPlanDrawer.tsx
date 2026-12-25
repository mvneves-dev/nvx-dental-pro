import { useState } from 'react'
import type {
  TreatmentPlanV2,
  TreatmentItemV2,
  FinancialTransactionV2,
} from '../../../types/dentalFoundation'
import { generateId, totals, formatBRL, fdi } from '../../../utils/dentalEngine'
import { keys } from '../../agenda/config'
import { SlideOverDrawer } from '../../ui/SlideOverDrawer'
import type { Context } from '../PatientFormDrawer'
import type { Target } from './PatientRecordView'
import { faces } from './ToothDiagram'
export const methods = {
  pix: 'Pix',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  boleto: 'Boleto',
  dinheiro: 'Dinheiro',
}
export function Method({
  value,
  change,
}: {
  value: NonNullable<FinancialTransactionV2['paymentMethod']>
  change: (v: keyof typeof methods) => void
}) {
  return (
    <select
      aria-label="Forma de pagamento"
      value={value}
      onChange={(e) => change(keys(methods).find((k) => k === e.target.value) ?? 'pix')}
    >
      {keys(methods).map((k) => (
        <option key={k} value={k}>
          {methods[k]}
        </option>
      ))}
    </select>
  )
}
export function terms(t: Pick<TreatmentPlanV2, 'items' | 'discount' | 'installmentsCount'>) {
  const { first, each } = totals(t)
  return first === each
    ? t.installmentsCount + 'x de ' + formatBRL(each)
    : '1x de ' + formatBRL(first) + ' + ' + (t.installmentsCount - 1) + 'x de ' + formatBRL(each)
}
export function TreatmentPlanDrawer({
  g,
  p,
  plan,
  target,
  close,
}: Context & { plan: TreatmentPlanV2 | undefined; target: Target | undefined; close: () => void }) {
  const catalog = g.s.catalog.filter((c) => c.active)
  function item(id: string, initial?: Target): TreatmentItemV2 {
    const c = catalog.find((x) => x.id === id) ?? catalog[0]!
    return {
      id: generateId('it'),
      procedureId: c.id,
      procedureName: c.name,
      dentistId: g.office ? g.dentists[0]!.id : g.s.activeDentistId,
      price: c.defaultPrice,
      labCost: c.defaultLabCost,
      status: 'orcado',
      ...initial,
    }
  }
  const [items, set] = useState(() => plan?.items ?? (catalog.length ? [item('', target)] : [])),
    [discount, off] = useState(plan?.discount ?? 0),
    [installmentsCount, count] = useState(plan?.installmentsCount ?? 1),
    [error, warn] = useState('')
  const values = { items, discount, installmentsCount },
    sum = totals(values)
  return (
    <SlideOverDrawer
      title={plan ? 'Editar orçamento' : 'Novo orçamento'}
      size="lg"
      onClose={close}
      footer={
        <>
          {error && <p className="alert critico w-full">{error}</p>}
          <button className="btn" onClick={close}>
            Cancelar
          </button>
          <button className="btn primary" form="quote" disabled={!items.length}>
            Salvar orçamento
          </button>
        </>
      }
    >
      <form
        id="quote"
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const fields = { ...values, title: String(data.get('title')), notes: String(data.get('notes')) }
          const r = plan
            ? g.store.updateTreatmentPlan(plan.id, fields)
            : g.store.createTreatmentPlan({
                ...fields,
                code: generateId('ORC').slice(0, 12).toUpperCase(),
                patientId: p.id,
                status: 'rascunho',
                createdAt: new Date().toISOString(),
              })
          if (r.ok) {
            close()
            g.toast.notify('Orçamento salvo.')
          } else warn(r.error ?? 'Revise os itens.')
        }}
      >
        <label>
          Título
          <input name="title" required defaultValue={plan?.title} />
        </label>
        {items.map((i) => {
          function replace(next: TreatmentItemV2) {
            set(items.map((x) => (x.id === i.id ? next : x)))
          }
          return (
            <section className="surface space-y-2 bg-zinc-50 p-3" key={i.id}>
              <div className="bar">
                <select
                  className="flex-1"
                  aria-label="Procedimento"
                  value={i.procedureId}
                  onChange={(e) => {
                    const c = item(e.target.value)
                    replace({
                      ...i,
                      procedureId: c.procedureId,
                      procedureName: c.procedureName,
                      price: c.price,
                      labCost: c.labCost,
                    })
                  }}
                >
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn" onClick={() => set(items.filter((x) => x.id !== i.id))}>
                  Remover
                </button>
              </div>
              <div className="fields">
                <label>
                  Dente
                  <select
                    value={i.toothNumber ?? ''}
                    onChange={(e) => {
                      const next = { ...i }
                      if (e.target.value) next.toothNumber = Number(e.target.value)
                      else {
                        delete next.toothNumber
                        delete next.faces
                      }
                      replace(next)
                    }}
                  >
                    <option value="">Geral</option>
                    {[...fdi].sort().map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Executor
                  <select
                    disabled={!g.office}
                    value={i.dentistId}
                    onChange={(e) => replace({ ...i, dentistId: e.target.value })}
                  >
                    {g.dentists.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
                {(['price', 'labCost'] as const).map((k) => (
                  <label key={k}>
                    {k === 'price' ? 'Preço' : 'Laboratório'} (R$)
                    <input
                      type="number"
                      required
                      min="0"
                      step=".01"
                      value={i[k]}
                      onChange={(e) => replace({ ...i, [k]: Number(e.target.value) })}
                    />
                  </label>
                ))}
              </div>
              {i.toothNumber && (
                <div className="bar">
                  {keys(faces).map((f) => (
                    <label key={f} className="check">
                      <input
                        type="checkbox"
                        checked={i.faces?.includes(f) ?? false}
                        onChange={(e) =>
                          replace({
                            ...i,
                            faces: e.target.checked
                              ? [...(i.faces ?? []), f]
                              : (i.faces ?? []).filter((x) => x !== f),
                          })
                        }
                      />
                      {faces[f]}
                    </label>
                  ))}
                </div>
              )}
            </section>
          )
        })}
        <button
          type="button"
          className="btn"
          disabled={!catalog.length}
          onClick={() => set([...items, item('')])}
        >
          Adicionar procedimento
        </button>
        <div className="fields">
          <label>
            Desconto (R$)
            <input
              type="number"
              min="0"
              step=".01"
              value={discount}
              onChange={(e) => off(Number(e.target.value))}
            />
          </label>
          <label>
            Parcelas
            <input
              type="number"
              min="1"
              max="12"
              value={installmentsCount}
              onChange={(e) => count(Number(e.target.value) || 1)}
            />
          </label>
        </div>
        <label>
          Observações
          <textarea name="notes" defaultValue={plan?.notes} />
        </label>
        <div className="surface space-y-2 p-3 font-mono">
          Subtotal {formatBRL(sum.subtotal)} · Desconto {formatBRL(discount)}
          <p>
            Total {formatBRL(sum.net)} · {terms(values)}
          </p>
        </div>
      </form>
    </SlideOverDrawer>
  )
}
