import { useState } from 'react'
import type { FinancialTransactionV2 as Entry } from '../../types/dentalFoundation'
import {
  formatBRL as money,
  formatDateBR as date,
  calculateFinancialSummary as summary,
  transactionDay,
  shiftDay,
  pipeline,
  totals,
} from '../../utils/dentalEngine'
import { downloadCsv } from '../../utils/exportCsv'
import { normalize, percent } from '../agenda/config'
import { methods, Method } from '../patients/record/TreatmentPlanDrawer'
import { Actions, Csv, Dot, Grid, New, Options, Patient, Strip, Tabs, type View } from '../ui/Operations'
import { TransactionDrawer, kinds, states } from './TransactionDrawer'
import { DentistPayoutsSection } from './DentistPayoutsSection'
const cash = 'Caixa & Lançamentos',
  payout = 'Repasses por Dentista',
  plans = 'Pipeline de Orçamentos'
export default function FinancePayoutsView({ g }: View) {
  const [tab, set] = useState(cash)
  if (!g.office)
    return (
      <main className="clinic">
        <h2 className="font-semibold tracking-tight">Meu Repasse</h2>
        <DentistPayoutsSection g={g} />
      </main>
    )
  return (
    <main className="clinic">
      <Tabs labels={g.admin ? [cash, payout, plans] : [cash, plans]} tab={tab} set={set} />
      {tab === plans ? (
        <Pipeline g={g} />
      ) : tab === payout && g.admin ? (
        <DentistPayoutsSection g={g} />
      ) : (
        <Cash g={g} />
      )}
    </main>
  )
}
function Pipeline({ g }: View) {
  const [status, set] = useState(''),
    labels = {
      rascunho: 'Rascunho',
      aprovado: 'Aprovado',
      em_andamento: 'Em andamento',
      concluido: 'Concluído',
    }
  const all = g.s.treatmentPlans,
    rows = all.filter((p) => !status || status === p.status),
    info = pipeline(all)
  return (
    <>
      <Strip
        items={[
          ['Em negociação', money(info.open)],
          ['Conversão', percent(info.conversion), all.length + ' planos'],
        ]}
      />
      <div className="bar">
        <select aria-label="Status do plano" value={status} onChange={(e) => set(e.target.value)}>
          <option value="">Todos os status</option>
          <Options labels={labels} />
        </select>
      </div>
      <Grid
        heads={['Código', 'Paciente', 'Plano', 'Criação', 'Valor líquido', 'Status', 'Ação']}
        count={rows.length}
        reset={() => set('')}
      >
        {rows.map((p) => (
          <tr key={p.id}>
            <td className="font-mono">{p.code}</td>
            <td>
              <Patient g={g} id={p.patientId} plans />
            </td>
            <td>{p.title}</td>
            <td className="font-mono">{date(p.createdAt)}</td>
            <td className="font-mono">{money(totals(p).net)}</td>
            <td>
              <Dot
                label={labels[p.status]}
                tone={p.status === 'rascunho' ? 'bg-zinc-400' : 'bg-emerald-500'}
              />
            </td>
            <td>
              <button className="btn" onClick={() => g.openRecord(p.patientId, 1)}>
                Abrir plano
              </button>
            </td>
          </tr>
        ))}
      </Grid>
    </>
  )
}
function Settle({ g, t }: View & { t: Entry }) {
  const [method, set] = useState<keyof typeof methods>(t.paymentMethod ?? 'pix')
  return t.status === 'pago' ? (
    <button
      className="btn"
      onClick={() => g.toast.report(g.store.reopenTransaction(t.id), 'Lançamento reaberto.')}
    >
      Reabrir
    </button>
  ) : (
    <>
      <Method value={method} change={set} />
      <button
        className="btn"
        onClick={() => g.toast.report(g.store.markTransactionPaid(t.id, method), 'Baixa registrada.')}
      >
        Dar baixa
      </button>
    </>
  )
}
function Cash({ g }: View) {
  const [q, search] = useState(g.lookup),
    [kind, type] = useState(g.admin ? '' : 'receita'),
    [status, set] = useState(''),
    [method, pay] = useState(''),
    [period, range] = useState(''),
    [edit, show] = useState<Entry | null>()
  const all = g.s.transactions,
    month = g.today.slice(0, 7),
    start = shiftDay(g.today, -29),
    end = shiftDay(g.today, 6)
  const scope = all.filter((t) => {
    const day = transactionDay(t)
    return period === 'month'
      ? day.startsWith(month)
      : period === '30'
        ? day >= start && day <= g.today
        : true
  })
  const patient = (t: Entry) => (t.patientId ? g.patient(t.patientId).name : '')
  const rows = scope
    .filter(
      (t) =>
        (!kind || kind === t.kind) &&
        (!status || status === t.status) &&
        (!method || method === t.paymentMethod) &&
        normalize([t.code, t.description, patient(t)].join(' ')).includes(normalize(q.trim())),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const info = summary(scope),
    late = summary(scope.filter((t) => t.status === 'atrasado')).pendente,
    confirmed = all.filter((t) => t.status === 'pago' && transactionDay(t).startsWith(month)),
    week = all.filter((t) => t.dueDate >= g.today && t.dueDate <= end)
  const heads = ['Código', 'Vencimento', 'Descrição', 'Categoria', 'Pagamento', 'Valor', 'Status']
  function csv() {
    downloadCsv(
      'caixa-' + g.today + '.csv',
      [...heads, 'Paciente', 'Tipo', 'Baixa'],
      rows.map((t) => [
        t.code,
        date(t.dueDate),
        t.description,
        t.category,
        t.paymentMethod ? methods[t.paymentMethod] : '',
        t.amount,
        states[t.status],
        patient(t),
        kinds[t.kind],
        t.paidAt ? date(transactionDay(t)) : '',
      ]),
    )
  }
  return (
    <>
      <Strip
        items={
          g.admin
            ? [
                ['Recebido', money(info.receitas)],
                ['A receber', money(info.pendente - late), 'Pendente'],
                ['Em atraso', money(late), '', late > 0],
                ['Despesas pagas', money(info.despesas), 'Saldo ' + money(info.saldo)],
              ]
            : [
                ['Recebido no mês', money(summary(confirmed).receitas)],
                [
                  'A receber hoje',
                  money(summary(week.filter((t) => t.dueDate === g.today)).pendente),
                  '7 dias · ' + money(summary(week).pendente),
                ],
                ['Parcelas em atraso', all.filter((t) => t.status === 'atrasado').length],
                ['Recebimentos confirmados', confirmed.length, 'Mês atual'],
              ]
        }
      />
      <div className="bar">
        <input
          type="search"
          className="w-60"
          placeholder="Código, descrição ou paciente"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Tipo" disabled={!g.admin} value={kind} onChange={(e) => type(e.target.value)}>
          {g.admin && <option value="">Todos os tipos</option>}
          <Options labels={g.admin ? kinds : { receita: 'Receita' }} />
        </select>
        <select aria-label="Status" value={status} onChange={(e) => set(e.target.value)}>
          <option value="">Todos os status</option>
          <Options labels={states} />
        </select>
        <select aria-label="Pagamento" value={method} onChange={(e) => pay(e.target.value)}>
          <option value="">Todos os métodos</option>
          <Options labels={methods} />
        </select>
        <select aria-label="Período" value={period} onChange={(e) => range(e.target.value)}>
          <option value="">Todo o período</option>
          <option value="month">Mês atual</option>
          <option value="30">Últimos 30 dias</option>
        </select>
        <span className="ml-auto count">{rows.length}</span>
        <Csv run={csv} />
        <New label="Novo lançamento" run={() => show(null)} />
      </div>
      <Grid
        count={rows.length}
        heads={[...heads, 'Ações']}
        reset={() => {
          search('')
          type(g.admin ? '' : 'receita')
          set('')
          pay('')
          range('')
        }}
      >
        {rows.map((t) => (
          <tr className="group" key={t.id}>
            <td className="font-mono text-xs">{t.code}</td>
            <td className="font-mono">{date(t.dueDate)}</td>
            <td>
              {t.description}
              {t.patientId && (
                <small>
                  <Patient g={g} id={t.patientId} />
                </small>
              )}
            </td>
            <td>{t.category}</td>
            <td>{t.paymentMethod ? methods[t.paymentMethod] : 'A definir'}</td>
            <td
              className={
                'font-mono tabular-nums ' + (t.kind === 'despesa' ? 'text-red-600' : 'text-emerald-700')
              }
            >
              {t.kind === 'despesa' ? '−' : '+'}
              {money(t.amount)}
            </td>
            <td>
              <Dot
                label={states[t.status]}
                tone={
                  t.status === 'pago'
                    ? 'bg-emerald-500'
                    : t.status === 'atrasado'
                      ? 'bg-red-500'
                      : 'bg-amber-500'
                }
              />
            </td>
            <td>
              <Actions
                edit={() => show(t)}
                remove={() => g.toast.report(g.store.deleteTransaction(t.id), 'Lançamento excluído.')}
              >
                <Settle g={g} t={t} />
              </Actions>
            </td>
          </tr>
        ))}
      </Grid>
      {edit !== undefined && <TransactionDrawer g={g} row={edit} close={() => show(undefined)} />}
    </>
  )
}
