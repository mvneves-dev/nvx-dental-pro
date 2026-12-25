import { Fragment, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { ChevronDown, ChevronRight, Printer } from 'lucide-react'
import {
  calculateDentistPayouts,
  formatBRL as money,
  formatDateBR as date,
  printSheet,
} from '../../utils/dentalEngine'
import { downloadCsv } from '../../utils/exportCsv'
import { percent } from '../agenda/config'
import { Csv, Grid, type View } from '../ui/Operations'
export function DentistPayoutsSection({ g }: View) {
  const rows = calculateDentistPayouts(g.admin ? g.s.dentists : g.dentists, g.s.treatmentPlans)
  const [open, set] = useState(g.admin ? '' : g.s.activeDentistId),
    [print, select] = useState('')
  const heads = ['Conclusão', 'Paciente', 'Dente', 'Procedimento', 'Valor', 'Laboratório', 'Repasse']
  function detail(r: (typeof rows)[number], paper = false) {
    const d = g.dentist(r.dentistId)
    const items = r.details.map((i) => [
      i.completedAt ? date(i.completedAt) : 'Sem data',
      g.patient(i.patientId).name,
      i.toothNumber ?? '—',
      i.procedureName,
      i.price,
      i.labCost,
      i.payout,
    ])
    return (
      <section className={paper ? '' : 'p-3 bg-zinc-50'}>
        <div className="bar mb-3">
          <b className="mr-auto">Procedimentos concluídos · {r.details.length}</b>
          {!paper && (
            <>
              <Csv
                run={() =>
                  downloadCsv(
                    'repasse-' + d.id + '-' + g.today + '.csv',
                    ['Dentista', 'CRO', 'Comissão', ...heads],
                    items.map((i) => [d.name, d.cro, percent(d.commissionPercent), ...i]),
                  )
                }
              />
              <button
                className="btn"
                onClick={() => {
                  flushSync(() => select(d.id))
                  printSheet('payout')
                }}
              >
                <Printer strokeWidth={1.75} />
                Imprimir extrato A4
              </button>
            </>
          )}
        </div>
        <table className="bg-white">
          <thead>
            <tr>
              {heads.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item, j) => (
              <tr key={j}>
                {item.map((v, k) => (
                  <td key={k} className={k === 1 || k === 3 ? '' : 'font-mono tabular-nums'}>
                    {k >= 4 ? money(Number(v)) : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && <p className="empty">Nenhum procedimento concluído.</p>}
        {paper && (
          <>
            <p className="font-mono">
              Base líquida {money(r.net)} · Comissão {percent(r.commissionPercent)} · Repasse{' '}
              {money(r.commission)}
            </p>
            <div className="mt-20 flex justify-between break-inside-avoid">
              <span className="w-2/5 border-t pt-2">Responsável pela clínica</span>
              <span className="w-2/5 border-t pt-2">{d.name}</span>
            </div>
          </>
        )}
      </section>
    )
  }
  const r = rows.find((x) => x.dentistId === print),
    clinic = g.s.clinic
  return (
    <>
      <Grid
        count={rows.length}
        heads={[
          'Dentista / CRO',
          'Especialidade',
          'Itens',
          'Produção bruta',
          'Custo lab.',
          'Base líquida',
          'Comissão',
          'Repasse',
        ]}
      >
        {rows.map((x) => {
          const d = g.dentist(x.dentistId),
            expanded = open === d.id,
            Icon = expanded ? ChevronDown : ChevronRight
          return (
            <Fragment key={d.id}>
              <tr>
                <td>
                  <button
                    className="bar text-left font-medium"
                    aria-expanded={expanded}
                    onClick={() => set(expanded ? '' : d.id)}
                  >
                    <Icon strokeWidth={1.75} />
                    <span>
                      {d.name}
                      <small className="font-mono">{d.cro}</small>
                    </span>
                  </button>
                </td>
                <td>{d.specialty}</td>
                {[
                  x.details.length,
                  money(x.production),
                  money(x.labCost),
                  money(x.net),
                  percent(d.commissionPercent),
                  money(x.commission),
                ].map((v, i) => (
                  <td key={i} className="font-mono tabular-nums last:font-semibold">
                    {v}
                  </td>
                ))}
              </tr>
              {expanded && (
                <tr>
                  <td colSpan={8} className="p-0">
                    {detail(x)}
                  </td>
                </tr>
              )}
            </Fragment>
          )
        })}
      </Grid>
      {r &&
        createPortal(
          <article className="print-only" id="payout-sheet">
            <h1>{clinic.name} · Extrato de repasse</h1>
            <p>
              {clinic.cnpj} · {clinic.croClinic} · {clinic.phone}
              <br />
              {clinic.address}
            </p>
            <p>
              {r.dentistName} · {g.dentist(r.dentistId).cro} · Emitido em {date(g.today)}
            </p>
            {detail(r, true)}
          </article>,
          document.body,
        )}
    </>
  )
}
