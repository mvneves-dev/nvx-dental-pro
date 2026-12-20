import { BadgePercent, ClipboardCheck, Download, Wallet } from 'lucide-react'
import { useState } from 'react'
import { downloadCsv } from '../../utils/exportCsv'
import { formatBRL, formatDateBR } from '../../utils/format'
import { Metric, ReadOnlyNotice } from '../operationsUI'
import type { PatientStore } from '../patients/patientUI'

export function CommissionsPanel({ store, onPatient }: { store: PatientStore; onPatient: (id: string) => void }) {
  const [dentistId, setDentistId] = useState('')
  const result = store.getDentistCommissions()
  if (!result.ok) return null
  const report = result.data.find((entry) => entry.dentistId === dentistId) ?? result.data[0]
  if (!report) return <p className="empty-copy">Nenhum dentista cadastrado.</p>
  const patientName = (id: string) => store.state.patients.find((patient) => patient.id === id)?.name

  function exportReport() {
    if (!report) return
    downloadCsv('comissoes-' + report.dentistId + '.csv',
      ['Registro', 'Dentista', 'Paciente', 'Descrição', 'Data', 'Produção', 'Receita paga proporcional', 'Comissão'],
      [
        ...report.rows.map((row) => ['Produção', report.dentistName, patientName(row.patientId), row.procedure + ' · ' + row.planTitle, '', row.production, undefined, row.commission]),
        ...report.receipts.map(({ transaction, patientId, allocated }) => ['Receita paga', report.dentistName, patientName(patientId), transaction.description,
          formatDateBR(transaction.paidAt ?? transaction.dueDate), undefined, allocated, undefined]),
        ['Total', report.dentistName, '', '', '', report.production, report.paidReceipts, report.commission],
      ])
  }

  return <div className="view-stack">
    <div className="section-head operations-head">
      <div><h2>{store.state.activeRole === 'dentist' ? 'Minhas comissões e produção' : 'Comissões por dentista'}</h2>
        <p>{report.dentistName} · <span className="numeric">{report.percent}%</span> de comissão sobre produção líquida concluída</p></div>
      <div className="inline-actions">{store.state.activeRole === 'admin' && <select className="compact-field" value={report.dentistId}
        onChange={(event) => setDentistId(event.target.value)} aria-label="Filtrar comissão por dentista">
        {result.data.map((entry) => <option value={entry.dentistId} key={entry.dentistId}>{entry.dentistName}</option>)}</select>}
        <button type="button" className="button secondary" onClick={exportReport}><Download size={16} /> Exportar CSV</button></div>
    </div>
    {store.state.activeRole === 'dentist' && <ReadOnlyNotice>Dados do profissional selecionado no perfil de demonstração.</ReadOnlyNotice>}
    <div className="ops-metrics">
      <Metric label="Procedimentos concluídos" value={String(report.rows.length)} icon={ClipboardCheck} />
      <Metric label="Produção líquida" value={formatBRL(report.production)} icon={Wallet} tone="blue" />
      <Metric label="Receitas pagas vinculadas" value={formatBRL(report.paidReceipts)} icon={Wallet} tone="violet">Rateio por valor dos procedimentos</Metric>
      <Metric label="Comissão a repassar" value={formatBRL(report.commission)} icon={BadgePercent} tone="amber" />
    </div>
    <section className="panel clinical-panel">
      <div className="section-head"><h2>Composição do repasse</h2></div>
      {!report.rows.length ? <p className="empty-copy">Nenhum procedimento concluído em plano aprovado.</p> :
        <div className="patient-table-wrap ops-table"><table className="patient-table"><thead><tr><th>Procedimento</th><th>Paciente</th><th>Produção líquida</th><th>Comissão</th></tr></thead>
          <tbody>{report.rows.map((row) => <tr key={row.planId + row.id}>
            <td><strong>{row.procedure}</strong><small className="cell-detail">{row.planTitle}</small></td>
            <td><button type="button" className="text-button" onClick={() => onPatient(row.patientId)}>{patientName(row.patientId) ?? 'Paciente'}</button></td>
            <td className="numeric">{formatBRL(row.production)}</td><td className="numeric">{formatBRL(row.commission)}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
    <section className="panel clinical-panel">
      <div className="section-head"><div><h2>Recebimentos vinculados</h2><p>Receita paga, rateada pelo valor de cada procedimento no plano.</p></div></div>
      {!report.receipts.length ? <p className="empty-copy">Nenhum recebimento vinculado.</p> :
        <div className="patient-table-wrap ops-table"><table className="patient-table"><thead><tr><th>Lançamento</th><th>Paciente</th><th>Data do pagamento</th><th>Valor proporcional</th></tr></thead>
          <tbody>{report.receipts.map(({ transaction, patientId, allocated }) => <tr key={transaction.id}>
            <td>{transaction.description}</td><td><button type="button" className="text-button" onClick={() => onPatient(patientId)}>{patientName(patientId) ?? 'Paciente'}</button></td>
            <td className="numeric">{formatDateBR(transaction.paidAt ?? transaction.dueDate)}</td><td className="numeric">{formatBRL(allocated)}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </div>
}
