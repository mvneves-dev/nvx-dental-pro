import { ArrowDownLeft, ArrowUpRight, Clock3, Download, Plus, Search, Trash2, TriangleAlert, Wallet } from 'lucide-react'
import { useState } from 'react'
import { foldText } from '../../utils/clinic'
import { downloadCsv } from '../../utils/exportCsv'
import { paymentLabels, sumAmounts, transactionStatus, transactionStatuses } from '../../utils/finance'
import { formatBRL, formatDateBR } from '../../utils/format'
import { Feedback, Metric, ModuleTabs } from '../operationsUI'
import type { PatientStore } from '../patients/patientUI'
import { CashFlowChart } from './CashFlowChart'
import { CommissionsPanel } from './CommissionsPanel'
import { DebtsPanel } from './DebtsPanel'
import { TransactionModal } from './TransactionModal'

export function FinancialView({ store, today, onPatient }: {
  store: PatientStore; today: string; onPatient: (id: string) => void
}) {
  const { state } = store
  const admin = state.activeRole === 'admin'
  const dentist = state.activeRole === 'dentist'
  const [section, setSection] = useState<'cash' | 'debts' | 'commissions'>(dentist ? 'commissions' : 'cash')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [payment, setPayment] = useState('')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const tabs = [
    ...(!dentist ? [{ id: 'cash', label: admin ? 'Fluxo de caixa' : 'Contas a receber' }, { id: 'debts', label: 'Inadimplência' }] as const : []),
    ...(state.activeRole !== 'reception' ? [{ id: 'commissions', label: dentist ? 'Minhas comissões / produção' : 'Comissões' }] as const : []),
  ]
  const visible = tabs.some(({ id }) => id === section) ? section : dentist ? 'commissions' : 'cash'
  const patientName = (id: string | undefined) => state.patients.find((patient) => patient.id === id)?.name
  const rows = dentist ? [] : state.transactions.filter((entry) => admin || entry.type === 'receita')
    .map((entry) => ({ ...entry, status: transactionStatus(entry, today) }))
  const term = foldText(query.trim())
  const filtered = rows.filter((entry) => (!admin || !type || type === entry.type) &&
    (!status || status === entry.status) && (!payment || payment === entry.paymentMethod) &&
    foldText([entry.description, entry.category, patientName(entry.patientId)].join(' ')).includes(term))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const income = sumAmounts(rows.filter((entry) => entry.type === 'receita' && entry.status === 'pago'))
  const expense = sumAmounts(rows.filter((entry) => entry.type === 'despesa' && entry.status === 'pago'))
  const open = sumAmounts(rows.filter((entry) => entry.type === 'receita' && entry.status !== 'pago'))
  const overdue = sumAmounts(rows.filter((entry) => entry.type === 'receita' && entry.status === 'atrasado'))

  function pay(id: string) {
    const result = store.markTransactionPaid(id, today)
    setError(result.ok ? '' : result.error)
    setSuccess(result.ok ? 'Pagamento registrado.' : '')
  }

  function remove(id: string) {
    if (!window.confirm('Excluir este lançamento financeiro?')) return
    const result = store.deleteTransaction(id)
    setError(result.ok ? '' : result.error)
    setSuccess(result.ok ? 'Lançamento excluído.' : '')
  }

  function exportRows() {
    downloadCsv('lancamentos-' + today + '.csv',
      ['Descrição', 'Categoria', 'Tipo', 'Paciente', 'Vencimento', 'Pagamento', 'Forma de pagamento', 'Valor (R$)', 'Status'],
      filtered.map((entry) => [entry.description, entry.category, entry.type === 'receita' ? 'Receita' : 'Despesa',
        patientName(entry.patientId), formatDateBR(entry.dueDate), entry.paidAt ? formatDateBR(entry.paidAt) : '',
        paymentLabels[entry.paymentMethod], entry.amount, transactionStatuses[entry.status]]))
  }

  return <div className="view-stack">
    <div className="view-intro"><div><h1>Financeiro</h1><p>{dentist ? 'Consulte sua produção clínica e o repasse calculado.' :
      admin ? 'Acompanhe recebimentos, despesas e comissões da clínica.' : 'Consulte cobranças e registre pagamentos de pacientes.'}</p></div>
      {admin && visible === 'cash' && <button type="button" className="button primary" onClick={() => setAdding(true)}><Plus size={17} /> Novo lançamento</button>}</div>
    <ModuleTabs items={tabs} selected={visible} onSelect={(next) => { setSection(next); setError(''); setSuccess('') }} />
    <Feedback error={error} success={success} />
    {visible === 'cash' && <>
      <div className="ops-metrics">
        <Metric label="Receitas pagas" value={formatBRL(income)} icon={ArrowDownLeft} />
        {admin && <><Metric label="Despesas pagas" value={formatBRL(expense)} icon={ArrowUpRight} tone="blue" />
          <Metric label="Saldo líquido" value={formatBRL(income - expense)} icon={Wallet} tone="violet">Receitas pagas menos despesas pagas</Metric></>}
        <Metric label="A receber" value={formatBRL(open)} icon={Clock3} tone="blue">Inclui valores em atraso</Metric>
        <Metric label="Em atraso" value={formatBRL(overdue)} icon={TriangleAlert} tone="amber" />
      </div>
      {admin && <CashFlowChart rows={filtered} />}
      <section className="panel clinical-panel">
        <div className="section-head"><div><h2>Lançamentos</h2><p><span className="numeric">{filtered.length}</span> registros encontrados</p></div>
          <button type="button" className="button secondary" onClick={exportRows}><Download size={16} /> Exportar CSV</button></div>
        <div className="patient-filters">
          <label className="directory-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Descrição, categoria ou paciente" aria-label="Buscar lançamentos" /></label>
          {admin && <select className="compact-field" aria-label="Tipo de lançamento" value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">Todos os tipos</option><option value="receita">Receita</option><option value="despesa">Despesa</option></select>}
          <select className="compact-field" aria-label="Status de pagamento" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Todos os status</option>{Object.entries(transactionStatuses).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select>
          <select className="compact-field" aria-label="Forma de pagamento" value={payment} onChange={(event) => setPayment(event.target.value)}>
            <option value="">Todas as formas de pagamento</option>{Object.entries(paymentLabels).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select>
        </div>
        {!filtered.length ? <p className="empty-copy">Nenhum lançamento corresponde aos filtros.</p> : <div className="patient-table-wrap"><table className="patient-table">
          <thead><tr><th>Descrição</th><th>Categoria</th><th>Paciente</th><th>Vencimento</th><th>Pagamento</th><th>Valor</th><th>Status</th><th>Ações</th></tr></thead>
          <tbody>{filtered.map((entry) => <tr key={entry.id}>
            <td>{entry.description}</td><td>{entry.category}</td>
            <td>{entry.patientId && patientName(entry.patientId) ? <button className="text-button" type="button" onClick={() => onPatient(entry.patientId!)}>{patientName(entry.patientId)}</button> : '—'}</td>
            <td className="numeric">{formatDateBR(entry.dueDate)}</td><td>{paymentLabels[entry.paymentMethod]}</td>
            <td className={'numeric ' + (entry.type === 'despesa' ? 'overdue-date' : 'income-value')}>{entry.type === 'despesa' ? '−' : '+'}{formatBRL(entry.amount)}</td>
            <td><span className={'patient-status finance-' + entry.status}>{transactionStatuses[entry.status]}</span></td>
            <td><div className="inline-actions">{entry.status !== 'pago' && <button type="button" className="text-button" onClick={() => pay(entry.id)}>Dar baixa</button>}
              {admin && <button type="button" className="icon-button" aria-label={'Excluir ' + entry.description} onClick={() => remove(entry.id)}><Trash2 size={15} /></button>}</div></td>
          </tr>)}</tbody>
        </table></div>}
      </section>
    </>}
    {visible === 'debts' && <DebtsPanel state={state} today={today} rows={rows} onPay={pay} onPatient={onPatient} />}
    {visible === 'commissions' && <CommissionsPanel store={store} onPatient={onPatient} />}
    {admin && adding && <TransactionModal store={store} today={today} onClose={() => setAdding(false)}
      onSaved={() => { setAdding(false); setError(''); setSuccess('Lançamento salvo.') }} />}
  </div>
}
