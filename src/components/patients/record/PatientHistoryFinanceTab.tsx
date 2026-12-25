import { useState } from 'react'
import type { Context } from '../PatientFormDrawer'
import { formatBRL, formatDateBR } from '../../../utils/dentalEngine'
import { statuses } from '../../agenda/config'
import { Metrics } from '../PatientsDirectoryView'
import { Method, methods } from './TreatmentPlanDrawer'
export function PatientHistoryFinanceTab({ g, p }: Context) {
  const [choice, set] = useState<Record<string, keyof typeof methods>>({})
  const rows = g.s.transactions
    .filter((t) => t.patientId === p.id && t.kind === 'receita')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const state = (t: (typeof rows)[number]) =>
    t.status !== 'pago' && t.dueDate < g.today ? 'atrasado' : t.status
  const sum = (status?: string) =>
    formatBRL(rows.reduce((s, t) => s + (!status || state(t) === status ? t.amount : 0), 0))
  const now = g.today + g.now.toTimeString().slice(0, 5)
  const visits = g.s.appointments
    .filter((a) => a.patientId === p.id)
    .sort((a, b) => {
      const x = a.date + a.startTime,
        y = b.date + b.startTime
      return x >= now ? (y >= now ? x.localeCompare(y) : -1) : y >= now ? 1 : y.localeCompare(x)
    })
  return (
    <>
      {g.office ? (
        <>
          <Metrics
            rows={[
              ['Total contratado', sum()],
              ['Total pago', sum('pago')],
              ['Pendente', sum('pendente')],
              ['Atrasado', sum('atrasado')],
            ]}
          />
          <div className="surface overflow-auto">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Descrição</th>
                  <th>Vencimento</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th>Pagamento</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => {
                  const paid = t.status === 'pago',
                    method = choice[t.id] ?? t.paymentMethod ?? 'pix'
                  return (
                    <tr key={t.id}>
                      <td className="font-mono">{t.code}</td>
                      <td>{t.description}</td>
                      <td className="font-mono">{formatDateBR(t.dueDate)}</td>
                      <td className="font-mono">{formatBRL(t.amount)}</td>
                      <td>
                        <span
                          className={
                            'dot ' +
                            (paid
                              ? 'text-emerald-700'
                              : state(t) === 'atrasado'
                                ? 'text-red-700'
                                : 'text-amber-700')
                          }
                        >
                          {state(t)}
                        </span>
                      </td>
                      <td className="bar">
                        {!paid && <Method value={method} change={(m) => set({ ...choice, [t.id]: m })} />}
                        <button
                          className="btn"
                          onClick={() =>
                            g.toast.report(
                              paid
                                ? g.store.reopenTransaction(t.id)
                                : g.store.markTransactionPaid(t.id, method),
                              paid ? 'Parcela reaberta.' : 'Pagamento registrado.',
                            )
                          }
                        >
                          {paid ? 'Reabrir' : 'Dar baixa (pago)'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!rows.length && <p className="empty">Nenhum lançamento financeiro.</p>}
          </div>
        </>
      ) : (
        <small>Financeiro disponível para administração e recepção.</small>
      )}
      <div className="surface overflow-auto">
        <table>
          <thead>
            <tr>
              <th>Consultas</th>
              <th>Dentista</th>
              <th>Procedimento</th>
              <th>Status</th>
              <th>Agenda</th>
            </tr>
          </thead>
          <tbody>
            {visits.map((a) => (
              <tr key={a.id} className={a.date + a.startTime >= now ? 'bg-indigo-50/50' : ''}>
                <td className="font-mono">
                  {formatDateBR(a.date)} · {a.startTime}
                </td>
                <td>{g.dentist(a.dentistId).name}</td>
                <td>{a.procedureSummary}</td>
                <td data-status={a.status}>
                  <span className="status">{statuses[a.status]}</span>
                </td>
                <td>
                  <button
                    className="btn"
                    onClick={() => {
                      g.clear()
                      g.jump(a.date)
                      g.inspect(a)
                    }}
                  >
                    Ver na agenda
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visits.length && <p className="empty">Nenhuma consulta neste perfil.</p>}
      </div>
    </>
  )
}
