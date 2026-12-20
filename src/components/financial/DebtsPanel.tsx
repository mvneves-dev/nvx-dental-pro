import { MessageCircle } from 'lucide-react'
import type { DentalState, FinancialTransaction } from '../../types/dental'
import { whatsappHref } from '../../utils/clinic'
import { sumAmounts } from '../../utils/finance'
import { formatBRL, formatDateBR } from '../../utils/format'

export function DebtsPanel({ state, today, rows, onPay, onPatient }: {
  state: DentalState; today: string; rows: FinancialTransaction[]; onPay: (id: string) => void; onPatient: (id: string) => void
}) {
  const groups = new Map<string, FinancialTransaction[]>()
  for (const entry of rows) {
    if (entry.type !== 'receita' || entry.status === 'pago') continue
    const id = entry.patientId ?? state.treatmentPlans.find((plan) => plan.id === entry.treatmentPlanId)?.patientId ?? ''
    const group = groups.get(id) ?? []
    group.push(entry)
    groups.set(id, group)
  }
  const ordered = [...groups].sort((a, b) => sumAmounts(b[1]) - sumAmounts(a[1]))
  const currentDay = Date.parse(today)
  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Débitos de pacientes</h2><p>Receitas pendentes e vencidas por paciente.</p></div></div>
    {!ordered.length && <p className="empty-copy">Nenhuma receita em aberto.</p>}
    <div className="clinical-flow debt-list">{ordered.map(([id, entries]) => {
      const patient = state.patients.find((item) => item.id === id)
      const total = sumAmounts(entries)
      const sorted = [...entries].sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      const due = sorted[0]?.dueDate
      const href = patient && due ? whatsappHref(patient.phone, 'Olá, ' + patient.name.split(' ')[0] + '! Aqui é da ' + state.clinic.name +
        '. Consta um saldo em aberto de ' + formatBRL(total) + ', com primeiro vencimento em ' + formatDateBR(due) +
        '. Podemos ajudar com os dados para pagamento? Se já pagou, por favor desconsidere esta mensagem.') : undefined
      return <article className="clinical-subpanel debt-card" key={id}>
        <div className="section-head"><div>{patient ? <button type="button" className="text-button" onClick={() => onPatient(patient.id)}>{patient.name}</button> :
          <strong>Paciente sem vínculo</strong>}<p><span className="numeric">{entries.length}</span> lançamento(s) em aberto</p></div>
          <div className="inline-actions"><strong className="numeric">{formatBRL(total)}</strong>
            {href && <a href={href} target="_blank" rel="noreferrer" className="button secondary"><MessageCircle size={15} /> Cobrar via WhatsApp</a>}
          </div></div>
        {sorted.map((entry) => {
          const days = Math.max(0, Math.floor((currentDay - Date.parse(entry.dueDate)) / 86_400_000))
          return <div className="plan-item" key={entry.id}><div><strong>{entry.description}</strong><small>
            <span className="numeric">{formatDateBR(entry.dueDate)}</span>{days > 0 && <span className="overdue-date"> · {days} {days === 1 ? 'dia' : 'dias'} em atraso</span>}</small></div>
            <span className="numeric">{formatBRL(entry.amount)}</span><button type="button" className="text-button" onClick={() => onPay(entry.id)}>Dar baixa</button>
          </div>
        })}
      </article>
    })}</div>
  </section>
}
