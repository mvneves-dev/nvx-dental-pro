import type { FinancialTransaction } from '../../types/dental'
import { toCents, formatBRL } from '../../utils/format'

export function CashFlowChart({ rows }: { rows: FinancialTransaction[] }) {
  const groups = new Map<string, { income: number; expense: number }>()
  for (const entry of rows) {
    if (entry.status !== 'pago') continue
    const totals = groups.get(entry.category) ?? { income: 0, expense: 0 }
    if (entry.type === 'receita') totals.income += toCents(entry.amount)
    else totals.expense += toCents(entry.amount)
    groups.set(entry.category, totals)
  }
  const sorted = [...groups].sort(([, a], [, b]) => (b.income + b.expense) - (a.income + a.expense))
  const visible = sorted.slice(0, 8)
  if (sorted.length > 8) visible.push(['Outras categorias', sorted.slice(8).reduce((total, [, entry]) => ({
    income: total.income + entry.income, expense: total.expense + entry.expense,
  }), { income: 0, expense: 0 })])
  const max = Math.max(1, ...visible.flatMap(([, row]) => [row.income, row.expense]))
  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Receitas e despesas por categoria</h2><p>Valores pagos nos lançamentos selecionados.</p></div>
      <div className="chart-legend"><span><i className="legend-income" />Receitas</span><span><i className="legend-expense" />Despesas</span></div></div>
    {!visible.length ? <p className="empty-copy">Nenhum lançamento pago para exibir.</p> :
      <div className="cash-chart-scroll"><svg className="cash-chart" viewBox={'0 0 610 ' + (visible.length * 32 + 9)} role="img"
        aria-label="Comparação de receitas e despesas pagas por categoria">
        {visible.map(([category, { income, expense }], index) => {
          const y = 12 + index * 32
          const label = category.length > 25 ? category.slice(0, 24) + '…' : category
          return <g key={category + index}>
            <title>{category + ' · Receitas ' + formatBRL(income / 100) + ' · Despesas ' + formatBRL(expense / 100)}</title>
            <text x="0" y={y + 7} className="chart-month">{label}</text>
            <rect x="156" y={y - 3} width={income / max * 306} height="8" rx="3" className="legend-income" />
            <rect x="156" y={y + 8} width={expense / max * 306} height="8" rx="3" className="legend-expense" />
            <text x="608" y={y + 2} textAnchor="end" className="chart-axis">{income > 0 ? formatBRL(income / 100) : ''}</text>
            <text x="608" y={y + 14} textAnchor="end" className="chart-axis">{expense > 0 ? formatBRL(expense / 100) : ''}</text>
          </g>
        })}
      </svg></div>}
  </section>
}
