import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer, Trash2 } from 'lucide-react'
import { codes, leave, prescriptions } from '../../../data/clinicalCatalog'
import { keys, normalize } from '../../agenda/config'
import { printSheet, formatBRL, formatDateBR, totals, shiftDay } from '../../../utils/dentalEngine'
import { terms } from './TreatmentPlanDrawer'
import type { Context } from '../PatientFormDrawer'
const documents = ['Receituário odontológico', 'Atestado odontológico', 'Proposta de orçamento']
const labels = { name: 'Medicamento', route: 'Via de uso', amount: 'Quantidade', dose: 'Posologia' }
function drug(name = '') {
  return { name, route: '', amount: '', dose: '' }
}
export function ClinicalDocumentsTab({ g, p, proposal }: Context & { proposal: string }) {
  const plans = g.s.treatmentPlans.filter((t) => t.patientId === p.id),
    clinic = g.s.clinic
  const [mode, set] = useState(proposal || g.s.activeRole === 'reception' ? 2 : 0),
    [id, select] = useState(proposal || plans[0]?.id || ''),
    [valid, days] = useState(15)
  const [issuer, choose] = useState(g.dentists[0]!.id),
    [date, change] = useState(g.today),
    [start, begin] = useState(''),
    [end, stop] = useState(''),
    [duration, away] = useState(0),
    [cid, code] = useState(''),
    [consent, allow] = useState(false)
  const [items, update] = useState([drug()]),
    [instructions, write] = useState('')
  const d = g.dentist(issuer),
    plan = plans.find((t) => t.id === id)
  const text = normalize(items.flatMap((i) => Object.values(i)).join(' ') + ' ' + instructions)
  const conflicts = p.anamnesisAlerts.filter((a) =>
    [/amoxicilina|penicilina/, /dipirona/].some(
      (re) => re.test(text) && re.test(normalize(a.label + ' ' + (a.details ?? ''))),
    ),
  )
  const conflict = mode === 0 && conflicts.length > 0
  const invalid =
    conflict ||
    !date ||
    (mode === 0
      ? !items.length ||
        items.some(
          (i) =>
            Object.values(i).some((v) => !v.trim()) || ['Analgésico', 'Anti-inflamatório'].includes(i.name),
        )
      : mode === 1
        ? !start || end <= start || (!!cid && !consent)
        : !plan || valid < 1)
  const sheet = (
    <article className="paper">
      <header className="border-b-2 border-zinc-800 pb-4">
        <h1 className="text-xl font-semibold tracking-tight">{clinic.name}</h1>
        <p>
          {clinic.croClinic} · CNPJ {clinic.cnpj}
        </p>
        {clinic.address} · {clinic.phone} · {clinic.email}
      </header>
      <h2 className="my-6 text-center text-lg font-semibold">
        {mode === 1 && !duration ? 'Declaração de comparecimento' : documents[mode]}
      </h2>
      <div className="mb-6 border-b pb-3">
        <b>{p.name}</b> · CPF {p.cpf || 'não informado'}
        <p>
          {d.name} · {d.cro} · {formatDateBR(date)}
        </p>
      </div>
      {mode === 0 ? (
        <>
          {items.map((x, i) => (
            <section key={i} className="mb-5 break-inside-avoid">
              <b>
                {i + 1}. {x.name} · {x.amount}
              </b>
              <p>{x.route}</p>
              <p>{x.dose}</p>
            </section>
          ))}
          {instructions && (
            <>
              <b>Orientações pós-operatórias</b>
              <p>{instructions}</p>
            </>
          )}
        </>
      ) : mode === 1 ? (
        <>
          <p>
            Atesto que {p.name} compareceu para atendimento odontológico em {formatDateBR(date)}, das {start}{' '}
            às {end}.
            {duration > 0 &&
              ' Recomendo afastamento das atividades por ' +
                duration +
                (duration === 1 ? ' dia' : ' dias') +
                ' a partir desta data.'}
          </p>
          {cid && consent && <p>CID-10 incluído com autorização expressa do paciente · {cid}</p>}
        </>
      ) : plan ? (
        <>
          <b>
            {plan.code} · {plan.title}
          </b>
          <p>Proposta válida até {date && formatDateBR(shiftDay(date, valid))}</p>
          <table>
            <thead>
              <tr>
                <th>Procedimento</th>
                <th>Dente / Faces</th>
                <th>Valor</th>
              </tr>
            </thead>
            <tbody>
              {plan.items.map((i) => (
                <tr key={i.id}>
                  <td>{i.procedureName}</td>
                  <td>
                    {i.toothNumber ?? '—'} {i.faces?.join(', ')}
                  </td>
                  <td>{formatBRL(i.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <section className="mt-4 break-inside-avoid text-right font-mono">
            Subtotal {formatBRL(totals(plan).subtotal)} · Desconto {formatBRL(plan.discount)}
            <p>Total {formatBRL(totals(plan).net)}</p>
            {terms(plan)}
          </section>
          <p>{plan.notes}</p>
        </>
      ) : (
        <p>Nenhuma proposta cadastrada.</p>
      )}
      <footer className="mt-24 flex break-inside-avoid justify-around gap-8 text-center">
        <div className="flex-1 border-t border-zinc-600 pt-2">
          {d.name}
          <br />
          {d.cro}
        </div>
        {mode === 2 && (
          <div className="flex-1 border-t border-zinc-600 pt-2">
            Aceite de {p.name}
            <br />
            CPF {p.cpf}
          </div>
        )}
      </footer>
    </article>
  )
  return (
    <div className="flex flex-col gap-3 lg:flex-row">
      <div className="surface editor h-fit w-full shrink-0 space-y-3 p-4 lg:w-[380px]">
        <label>
          Documento
          <select value={mode} onChange={(e) => set(Number(e.target.value))}>
            {documents.map((x, i) => (
              <option key={x} value={i} disabled={i !== 2 && g.s.activeRole === 'reception'}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <label>
          Dentista emissor
          <select disabled={!g.office} value={issuer} onChange={(e) => choose(e.target.value)}>
            {g.dentists.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {x.cro}
              </option>
            ))}
          </select>
        </label>
        <label>
          Data
          <input type="date" value={date} onChange={(e) => change(e.target.value)} />
        </label>
        {mode === 0 ? (
          <>
            <div className="bar">
              {keys(prescriptions).map((k) => (
                <button
                  key={k}
                  className="btn whitespace-normal! h-auto! py-1!"
                  onClick={() => update(prescriptions[k].map(drug))}
                >
                  {k}
                </button>
              ))}
            </div>
            <small>Revise cada medicamento e preencha via, quantidade e posologia antes de imprimir.</small>
            {items.map((x, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 border-t pt-2">
                {keys(labels).map((k) => (
                  <label key={k}>
                    {labels[k]}
                    <input
                      value={x[k]}
                      onChange={(e) =>
                        update(items.map((y, j) => (i === j ? { ...y, [k]: e.target.value } : y)))
                      }
                    />
                  </label>
                ))}
                <button
                  title="Remover medicamento"
                  className="icon"
                  onClick={() => update(items.filter((_, j) => j !== i))}
                >
                  <Trash2 strokeWidth={1.75} />
                </button>
              </div>
            ))}
            <button className="btn" onClick={() => update([...items, drug()])}>
              Adicionar medicamento
            </button>
            <label>
              Orientações pós-operatórias
              <textarea value={instructions} onChange={(e) => write(e.target.value)} />
            </label>
          </>
        ) : mode === 1 ? (
          <>
            <div className="fields">
              <label>
                Início
                <input type="time" value={start} onChange={(e) => begin(e.target.value)} />
              </label>
              <label>
                Fim
                <input type="time" value={end} onChange={(e) => stop(e.target.value)} />
              </label>
            </div>
            <label>
              Afastamento
              <select value={duration} onChange={(e) => away(Number(e.target.value))}>
                {leave.map((x) => (
                  <option key={x} value={x}>
                    {x ? x + (x === 1 ? ' dia' : ' dias') : 'Apenas comparecimento'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              CID-10
              <select
                value={cid}
                onChange={(e) => {
                  code(e.target.value)
                  allow(false)
                }}
              >
                <option value="">Sem CID</option>
                {codes.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {cid && (
              <label className="check">
                <input type="checkbox" checked={consent} onChange={(e) => allow(e.target.checked)} />
                Paciente autorizou expressamente a inclusão do CID.
              </label>
            )}
          </>
        ) : (
          <>
            <label>
              Orçamento
              <select value={id} onChange={(e) => select(e.target.value)}>
                {plans.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} · {t.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Validade em dias
              <input type="number" min={1} value={valid} onChange={(e) => days(Number(e.target.value))} />
            </label>
          </>
        )}
        <button disabled={invalid} className="btn primary w-full" onClick={() => printSheet('document')}>
          <Printer strokeWidth={1.75} />
          Imprimir A4
        </button>
      </div>
      <div className="min-w-0 flex-1 overflow-auto">
        {conflict && (
          <div role="alert" className="alert critico mb-3">
            Conflito medicamentoso · {conflicts.map((a) => a.label).join(', ')}. Impressão bloqueada. Revise a
            alergia e selecione uma alternativa avaliada pelo dentista.
          </div>
        )}
        {sheet}
      </div>
      {!invalid && createPortal(<div id="printable-clinical-document">{sheet}</div>, document.body)}
    </div>
  )
}
