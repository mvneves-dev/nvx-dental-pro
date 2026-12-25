import { useState } from 'react'
import type { LabOrderV2 as Order } from '../../types/dentalFoundation'
import { formatBRL as money, formatDateBR as date } from '../../utils/dentalEngine'
import { downloadCsv } from '../../utils/exportCsv'
import { normalize } from '../agenda/config'
import {
  Actions,
  Csv,
  Dot,
  Grid,
  New,
  Options,
  Patient,
  Strip,
  Tabs,
  type View,
  type Metric,
} from '../ui/Operations'
import { LabOrderDrawer, stages } from './LabOrderDrawer'
import { RecallActions, recallInfo, daysBetween } from './RecallActions'
const lab = 'Pedidos de laboratório',
  radar = 'Radar de retornos'
export default function ProstheticsRecallView({ g }: View) {
  const [tab, set] = useState(lab)
  return (
    <main className="clinic">
      <Tabs labels={[lab, radar]} tab={tab} set={set} />
      {tab === lab ? <Orders g={g} /> : <Recall g={g} />}
    </main>
  )
}
const next: Partial<Record<Order['status'], [Order['status'], string]>> = {
  enviado: ['em_prova', 'Enviar p/ prova'],
  em_prova: ['recebido', 'Receber'],
  ajustes: ['recebido', 'Receber'],
  recebido: ['instalado', 'Instalar'],
}
function Orders({ g }: View) {
  const [q, search] = useState(g.lookup),
    [stage, set] = useState(''),
    [dentist, filter] = useState(''),
    [edit, show] = useState<Order | null>()
  const all = g.s.labOrders,
    open = all.filter((l) => l.status !== 'instalado'),
    late = open.filter((l) => l.expectedReturnDate < g.today)
  const rows = all
    .filter(
      (l) =>
        (!stage || l.status === stage) &&
        (!dentist || l.dentistId === dentist) &&
        normalize(
          [l.code, l.labName, l.workType, l.toothNumbers, g.patient(l.patientId).name].join(' '),
        ).includes(normalize(q.trim())),
    )
    .sort((a, b) => a.expectedReturnDate.localeCompare(b.expectedReturnDate))
  const items: Metric[] = [
    ['Em produção', open.filter((l) => l.status === 'enviado').length],
    ['Em prova / ajustes', open.filter((l) => l.status === 'em_prova' || l.status === 'ajustes').length],
    ['Atrasados', late.length, '', !!late.length],
  ]
  if (g.admin) items.push(['Custo em aberto', money(open.reduce((v, l) => v + l.cost, 0))])
  const heads = [
    'Código',
    'Paciente',
    'Trabalho e dentes',
    'Laboratório',
    'Dentista',
    'Envio',
    'Previsão',
    ...(g.admin ? ['Custo'] : []),
    'Etapa',
  ]
  function csv() {
    downloadCsv(
      'proteses-' + g.today + '.csv',
      heads,
      rows.map((l) => [
        l.code,
        g.patient(l.patientId).name,
        l.workType + ' · ' + l.toothNumbers,
        l.labName,
        g.dentist(l.dentistId).name,
        date(l.sentAt),
        date(l.expectedReturnDate),
        ...(g.admin ? [l.cost] : []),
        stages[l.status],
      ]),
    )
  }
  return (
    <>
      <Strip items={items} />
      <div className="bar">
        <input
          type="search"
          className="w-72"
          placeholder="Código, paciente, laboratório ou trabalho"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Etapa" value={stage} onChange={(e) => set(e.target.value)}>
          <option value="">Todas as etapas</option>
          <Options labels={stages} />
        </select>
        <select
          aria-label="Dentista"
          disabled={!g.office}
          value={g.office ? dentist : g.s.activeDentistId}
          onChange={(e) => filter(e.target.value)}
        >
          {g.office && <option value="">Todos os dentistas</option>}
          {(g.office ? g.s.dentists : g.dentists).map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <span className="count ml-auto">{rows.length}</span>
        <Csv run={csv} />
        <New label="Novo pedido de prótese" run={() => show(null)} />
      </div>
      <Grid
        heads={[...heads, 'Ações']}
        count={rows.length}
        reset={() => {
          set('')
          filter('')
          search('')
        }}
      >
        {rows.map((l) => {
          const action = next[l.status]
          return (
            <tr key={l.id} className="group">
              <td className="font-mono text-xs">{l.code}</td>
              <td>
                <Patient g={g} id={l.patientId} />
              </td>
              <td>
                {l.workType} · <span className="font-mono">{l.toothNumbers}</span>
              </td>
              <td>{l.labName}</td>
              <td>{g.dentist(l.dentistId).name}</td>
              <td className="font-mono">{date(l.sentAt)}</td>
              <td className="font-mono">
                {date(l.expectedReturnDate)}
                {late.includes(l) && (
                  <small className="rounded bg-red-50 px-1 text-red-600">
                    Atrasado {daysBetween(l.expectedReturnDate, g.today)}d
                  </small>
                )}
              </td>
              {g.admin && <td className="font-mono">{money(l.cost)}</td>}
              <td>
                <Dot
                  label={stages[l.status]}
                  tone={
                    l.status === 'instalado'
                      ? 'bg-emerald-500'
                      : late.includes(l)
                        ? 'bg-red-500'
                        : 'bg-zinc-400'
                  }
                />
              </td>
              <td>
                <Actions
                  edit={() => show(l)}
                  remove={() => g.toast.report(g.store.deleteLabOrder(l.id), 'Pedido excluído.')}
                >
                  {action && (
                    <button
                      className="btn"
                      onClick={() =>
                        g.toast.report(
                          g.store.updateLabOrder(l.id, { status: action[0] }),
                          'Etapa atualizada.',
                        )
                      }
                    >
                      {action[1]}
                    </button>
                  )}
                </Actions>
              </td>
            </tr>
          )
        })}
      </Grid>
      {edit !== undefined && <LabOrderDrawer g={g} row={edit} close={() => show(undefined)} />}
    </>
  )
}
function Recall({ g }: View) {
  const [period, set] = useState('late'),
    { dated, late, soon, missing, procedure } = recallInfo(g)
  const rows = period === 'late' ? late : period === 'soon' ? soon : dated
  const items: Metric[] = [
    ['Retornos vencidos', late.length, '', !!late.length],
    ['Vencem em 30 dias', soon.length],
    ['Sem data de recall', missing],
  ]
  if (g.admin)
    items.push([
      'Receita potencial estimada',
      procedure ? money((late.length + soon.length) * procedure.defaultPrice) : '—',
      procedure ? 'Vencidos e próximos · ' + procedure.name : 'Cadastre uma profilaxia',
    ])
  return (
    <>
      <Strip items={items} />
      <div className="bar">
        <select aria-label="Prazo de retorno" value={period} onChange={(e) => set(e.target.value)}>
          <option value="late">Vencidos</option>
          <option value="soon">Próximos 30 dias</option>
          <option value="all">Todos com recall</option>
        </select>
        <span className="count">{rows.length}</span>
      </div>
      <Grid
        count={rows.length}
        heads={[
          'Paciente',
          'Telefone',
          'Última visita',
          'Previsão',
          'Prazo',
          'Dentista preferencial',
          'Ações',
        ]}
        reset={() => set('all')}
      >
        {rows.map((p) => {
          const diff = daysBetween(g.today, p.nextRecallDate!)
          return (
            <tr key={p.id}>
              <td>
                <Patient g={g} id={p.id} />
              </td>
              <td className="font-mono">{p.phone}</td>
              <td className="font-mono">{p.lastVisitDate ? date(p.lastVisitDate) : '—'}</td>
              <td className="font-mono">{date(p.nextRecallDate!)}</td>
              <td className={'font-mono ' + (diff < 0 ? 'text-red-600' : '')}>
                {diff < 0 ? -diff + 'd de atraso' : diff ? diff + 'd restantes' : 'Hoje'}
              </td>
              <td>{g.s.dentists.find((d) => d.id === p.preferredDentistId)?.name ?? 'Sem preferência'}</td>
              <td>
                <RecallActions g={g} p={p} />
              </td>
            </tr>
          )
        })}
      </Grid>
    </>
  )
}
