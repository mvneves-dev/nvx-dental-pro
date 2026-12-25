import { useState } from 'react'
import type { TreatmentPlanV2 } from '../../../types/dentalFoundation'
import { totals, formatBRL, formatDateBR } from '../../../utils/dentalEngine'
import type { Context } from '../PatientFormDrawer'
import type { Target } from './PatientRecordView'
import { TreatmentPlanDrawer, Method, methods, terms } from './TreatmentPlanDrawer'
import { DeleteButton } from '../../ui/SlideOverDrawer'
import { Metrics } from '../PatientsDirectoryView'
const labels = {
  rascunho: 'Rascunho',
  aprovado: 'Aprovado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  em_execucao: 'Em execução',
  orcado: 'Orçado',
  cancelado: 'Cancelado',
}
const progress = (items: TreatmentPlanV2['items']) =>
  Math.round(
    (100 * items.filter((i) => i.status === 'concluido').length) /
      Math.max(1, items.filter((i) => i.status !== 'cancelado').length),
  )
function Plan({
  g,
  t,
  edit,
  print,
}: {
  g: Context['g']
  t: TreatmentPlanV2
  edit: () => void
  print: () => void
}) {
  const [ask, set] = useState(false),
    [approve, show] = useState(false),
    [method, pay] = useState<keyof typeof methods>('pix'),
    [finish, choose] = useState(''),
    [note, auto] = useState(true)
  const draft = t.status === 'rascunho',
    can = g.s.activeRole !== 'reception',
    mine = g.admin || t.items.every((i) => i.dentistId === g.s.activeDentistId)
  return (
    <details className="surface p-3" open>
      <summary className="text-sm">
        <span className="font-mono text-xs text-zinc-500">
          {t.code} · {formatDateBR(t.createdAt)}
        </span>
        　<b>{t.title}</b>　<span className="dot">{labels[t.status]}</span>　
        <span className="font-mono">
          {formatBRL(totals(t).net)} · {terms(t)}
        </span>
      </summary>
      <div className="my-3 h-1 rounded bg-zinc-100">
        <div className="h-full rounded bg-emerald-600" style={{ width: progress(t.items) + '%' }} />
      </div>
      <div className="bar">
        {draft && can && mine && (
          <>
            <button className="btn" onClick={edit}>
              Editar
            </button>
            <DeleteButton
              confirming={ask}
              onAsk={set}
              onDelete={() => g.toast.report(g.store.deleteTreatmentPlan(t.id), 'Plano excluído.')}
            />
          </>
        )}
        <button className="btn" onClick={print}>
          Imprimir orçamento A4
        </button>
        {draft && g.office && (
          <button className="btn primary" onClick={() => show(!approve)}>
            Aprovar & gerar parcelas
          </button>
        )}
      </div>
      {draft && approve && (
        <form
          className="bar my-3 items-end! rounded bg-zinc-50 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            g.toast.report(
              g.store.approveTreatmentPlan(t.id, {
                paymentMethod: method,
                firstDueDate: String(data.get('date')),
                installmentsCount: Number(data.get('count')),
                discount: Number(data.get('discount')),
              }),
              'Orçamento aprovado e parcelas geradas.',
            )
          }}
        >
          <Method value={method} change={pay} />
          <label>
            1º vencimento
            <input type="date" name="date" required defaultValue={g.today} />
          </label>
          <label>
            Parcelas
            <input type="number" name="count" min={1} max={12} required defaultValue={t.installmentsCount} />
          </label>
          <label>
            Desconto (R$)
            <input type="number" name="discount" min={0} step=".01" required defaultValue={t.discount} />
          </label>
          <button className="btn primary">Confirmar aprovação</button>
        </form>
      )}
      <div className="mt-3 overflow-auto">
        <table>
          <thead>
            <tr>
              <th>Procedimento</th>
              <th>Dente / Faces</th>
              <th>Executor</th>
              <th>Preço</th>
              {g.admin && <th>Laboratório</th>}
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {t.items.map((i) => (
              <tr key={i.id}>
                <td>{i.procedureName}</td>
                <td className="font-mono">
                  {i.toothNumber ?? '—'} {i.faces?.join(', ')}
                </td>
                <td>{g.dentist(i.dentistId)?.name}</td>
                <td className="font-mono">{formatBRL(i.price)}</td>
                {g.admin && <td className="font-mono">{formatBRL(i.labCost)}</td>}
                <td className="bar">
                  {labels[i.status]}
                  {!draft &&
                    can &&
                    (g.admin || i.dentistId === g.s.activeDentistId) &&
                    (i.status === 'aprovado' ? (
                      <button
                        className="btn"
                        onClick={() =>
                          g.toast.report(
                            g.store.updateTreatmentItemStatus(t.id, i.id, 'em_execucao'),
                            'Procedimento iniciado.',
                          )
                        }
                      >
                        Iniciar
                      </button>
                    ) : i.status === 'em_execucao' ? (
                      <button className="btn" onClick={() => choose(i.id)}>
                        Concluir
                      </button>
                    ) : null)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {finish && (
        <div className="bar mt-2">
          <label className="check">
            <input type="checkbox" checked={note} onChange={(e) => auto(e.target.checked)} />
            Registrar evolução clínica automaticamente
          </label>
          <button className="btn" onClick={() => choose('')}>
            Cancelar
          </button>
          <button
            className="btn primary"
            onClick={() => {
              if (
                g.toast.report(
                  g.store.updateTreatmentItemStatus(t.id, finish, 'concluido', { createClinicalNote: note }),
                  'Item concluído.',
                )
              )
                choose('')
            }}
          >
            Confirmar conclusão
          </button>
        </div>
      )}
    </details>
  )
}
export function TreatmentPlansTab({
  g,
  p,
  target,
  print,
}: Context & { target: Target | undefined; print: (id: string) => void }) {
  const [id, set] = useState(target ? 'tooth' : '')
  const list = g.s.treatmentPlans.filter((t) => t.patientId === p.id),
    sum = (draft: boolean) =>
      formatBRL(
        list.filter((t) => (t.status === 'rascunho') === draft).reduce((s, t) => s + totals(t).net, 0),
      )
  return (
    <>
      <Metrics
        rows={[
          ['Em orçamento', sum(true)],
          ['Aprovado', sum(false)],
          ['Execução', progress(list.flatMap((t) => t.items)) + '%'],
          ['Planos', list.length],
        ]}
      />
      {g.s.activeRole !== 'reception' && (
        <button className="btn primary" onClick={() => set('new')}>
          Novo orçamento
        </button>
      )}
      {list.map((t) => (
        <Plan key={t.id} g={g} t={t} edit={() => set(t.id)} print={() => print(t.id)} />
      ))}
      {!list.length && <p className="empty">Nenhum orçamento cadastrado.</p>}
      {id && (
        <TreatmentPlanDrawer
          g={g}
          p={p}
          target={id === 'tooth' ? target : undefined}
          plan={list.find((t) => t.id === id)}
          close={() => set('')}
        />
      )}
    </>
  )
}
