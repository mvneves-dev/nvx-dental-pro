import { Boxes, CalendarClock, Download, Minus, PackagePlus, Pencil, Plus, Search, TriangleAlert, Wallet } from 'lucide-react'
import { useState } from 'react'
import { foldText, inventoryAlerts } from '../../utils/clinic'
import { downloadCsv } from '../../utils/exportCsv'
import { formatBRL, formatDateBR, toCents } from '../../utils/format'
import { Feedback, Metric, ModuleTabs } from '../operationsUI'
import type { PatientStore } from '../patients/patientUI'
import { InventoryModals, inventoryCategories } from './InventoryModals'
import type { InventoryModal } from './InventoryModals'

const tabs = [{ id: 'stock', label: 'Insumos' }, { id: 'history', label: 'Histórico de movimentações' }] as const

export function InventoryView({ store, today }: { store: PatientStore; today: string }) {
  const { state } = store
  const canManage = state.activeRole !== 'dentist'
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('stock')
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [critical, setCritical] = useState(false)
  const [movementType, setMovementType] = useState('')
  const [modal, setModal] = useState<InventoryModal>()
  const [success, setSuccess] = useState('')
  const { low, expiring } = inventoryAlerts(state, today)
  const lowIds = new Set(low.map(({ id }) => id))
  const expiringIds = new Set(expiring.map(({ id }) => id))
  const totalValue = state.inventory.reduce((total, item) => total + toCents(item.unitCost * item.quantity), 0) / 100
  const lookup = new Map(state.inventory.map((item) => [item.id, item]))
  const items = state.inventory.filter((item) => (!category || item.category === category) &&
    foldText(item.name + ' ' + item.sku).includes(foldText(query.trim())) &&
    (!critical || lowIds.has(item.id) || expiringIds.has(item.id))).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const movements = state.inventoryMovements.filter(({ type }) => !movementType || movementType === type)
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO))

  return <div className="view-stack">
    <div className="view-intro"><div><h1>Estoque de insumos</h1><p>Controle saldos, lotes, vencimentos e movimentações da clínica.</p></div>
      {canManage && <button type="button" className="button primary" onClick={() => setModal({ kind: 'item' })}><PackagePlus size={17} /> Novo insumo</button>}</div>
    <div className="ops-metrics">
      <Metric label="Total de SKUs" value={String(state.inventory.length)} icon={Boxes} />
      <Metric label="Valor em estoque" value={formatBRL(totalValue)} icon={Wallet} tone="blue" />
      <Metric label="Abaixo do mínimo" value={String(low.length)} icon={TriangleAlert} tone={low.length ? 'red' : 'teal'} />
      <Metric label="Vencimento próximo ou vencido" value={String(expiring.length)} icon={CalendarClock} tone="amber">Lotes com saldo · próximos 30 dias</Metric>
    </div>
    <ModuleTabs items={tabs} selected={tab} onSelect={setTab} />
    <Feedback success={success} />
    {tab === 'stock' && <section className="panel clinical-panel">
      <div className="section-head"><div><h2>Insumos cadastrados</h2><p><span className="numeric">{items.length}</span> registros encontrados</p></div></div>
      <div className="patient-filters">
        <label className="directory-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)}
          aria-label="Buscar insumo por nome ou SKU" placeholder="Buscar insumo por nome ou SKU" /></label>
        <select className="compact-field" aria-label="Categoria do insumo" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">Todas as categorias</option>{inventoryCategories.map((value) => <option key={value}>{value}</option>)}</select>
        <label className="check-pill"><input type="checkbox" checked={critical} onChange={(event) => setCritical(event.target.checked)} /> Somente alertas críticos</label>
      </div>
      {!items.length ? <p className="empty-copy">Nenhum insumo corresponde aos filtros.</p> : <div className="patient-table-wrap"><table className="patient-table">
        <thead><tr><th>Insumo</th><th>Nível / mínimo</th><th>Lote</th><th>Validade</th><th>Custo unitário</th><th>Valor total</th><th>Ações</th></tr></thead>
        <tbody>{items.map((item) => {
          const expired = !!item.expiresAt && item.expiresAt < today
          const risk = expired ? 'Vencido' : expiringIds.has(item.id) ? 'Vence em breve' : undefined
          const max = item.minQuantity || Math.max(item.quantity, 1)
          return <tr key={item.id}><td><strong>{item.name}</strong><small className="cell-detail">
            <span className="numeric">{item.sku}</span> · {item.category}</small></td>
          <td className={lowIds.has(item.id) ? 'stock-level stock-low' : 'stock-level'}>
            <span className="numeric">{item.quantity} / {item.minQuantity}</span> {item.unit}
            <progress className="clinical-progress" max={max} value={Math.min(item.quantity, max)} aria-label={'Estoque de ' + item.name} /></td>
          <td className="numeric">{item.batch || '—'}</td><td><span className="numeric">{item.expiresAt ? formatDateBR(item.expiresAt) : '—'}</span>
            {risk && <small className={'patient-status risk-tag ' + (expired ? 'finance-atrasado' : 'finance-pendente')}>{risk}</small>}</td>
          <td className="numeric">{formatBRL(item.unitCost)}</td><td className="numeric">{formatBRL(item.quantity * item.unitCost)}</td>
          <td><div className="inline-actions stock-actions">
            {canManage && <button type="button" className="text-button" onClick={() => setModal({ kind: 'entrada', item })}><Plus size={14} /> Entrada</button>}
            <button type="button" className="text-button" disabled={!item.quantity} onClick={() => setModal({ kind: 'saida', item })}><Minus size={14} /> Saída</button>
            {canManage && <button type="button" className="text-button" aria-label={'Editar ' + item.name} onClick={() => setModal({ kind: 'item', item })}><Pencil size={15} /> Editar</button>}
          </div></td></tr>
        })}</tbody>
      </table></div>}
    </section>}
    {tab === 'history' && <section className="panel clinical-panel">
      <div className="section-head"><div><h2>Histórico de movimentações</h2><p>Entradas e saídas que compõem o saldo de cada insumo.</p></div>
        <div className="inline-actions"><select className="compact-field" aria-label="Tipo de movimentação" value={movementType} onChange={(event) => setMovementType(event.target.value)}>
          <option value="">Todas as movimentações</option><option value="entrada">Entradas</option><option value="saida">Saídas</option></select>
          <button type="button" className="button secondary" onClick={() => downloadCsv('movimentacoes-' + today + '.csv',
            ['Data', 'SKU', 'Insumo', 'Tipo', 'Quantidade', 'Unidade', 'Motivo'], movements.map((movement) => {
              const item = lookup.get(movement.itemId)
              return [formatDateBR(movement.dateISO), item?.sku, item?.name, movement.type, movement.quantity, item?.unit, movement.reason]
            }))}><Download size={16} /> Exportar CSV</button></div></div>
      {!movements.length ? <p className="empty-copy">Nenhuma movimentação encontrada.</p> : <div className="patient-table-wrap ops-table">
        <table className="patient-table"><thead><tr><th>Data</th><th>Insumo</th><th>Tipo</th><th>Quantidade</th><th>Motivo</th></tr></thead>
          <tbody>{movements.map((movement) => {
            const item = lookup.get(movement.itemId)
            return <tr key={movement.id}><td className="numeric">{formatDateBR(movement.dateISO)}</td>
              <td>{item?.name ?? 'Insumo indisponível'}</td><td><span className={'patient-status finance-' + (movement.type === 'entrada' ? 'pago' : 'pendente')}>
                {movement.type === 'entrada' ? 'Entrada' : 'Saída'}</span></td>
              <td><span className="numeric">{movement.quantity}</span> {item?.unit}</td><td>{movement.reason}</td></tr>
          })}</tbody></table></div>}
    </section>}
    {modal && (canManage || modal.kind === 'saida') && <InventoryModals modal={modal} store={store} onClose={() => setModal(undefined)}
      onSaved={(message) => { setModal(undefined); setSuccess(message) }} />}
  </div>
}
