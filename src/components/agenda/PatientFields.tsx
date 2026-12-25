import { useState } from 'react'
import { Plus, AlertTriangle } from 'lucide-react'
import { normalize } from './config'
import type { Agenda } from './useAgenda'
import { getPatientPendingBalance, formatBRL } from '../../utils/dentalEngine'
export function Alerts({ g, id }: { g: Agenda; id: string }) {
  const p = g.patient(id)
  if (!p) return null
  const balance = getPatientPendingBalance(id, g.s.transactions)
  return (
    <div className="space-y-2">
      {p.anamnesisAlerts.map((x) => (
        <p key={x.id} className={'alert flex items-center gap-2 ' + x.severity}>
          <AlertTriangle strokeWidth={1.75} />
          {x.label} {x.details}
        </p>
      ))}
      {g.office && (
        <p
          className={
            'flex items-center justify-between rounded-md px-3 py-2 text-xs ' +
            (balance ? 'bg-amber-50 text-amber-800' : 'bg-zinc-50 text-zinc-500')
          }
        >
          Saldo pendente <span className="font-mono">{formatBRL(balance)}</span>
        </p>
      )}
    </div>
  )
}
export function PatientFields({
  g,
  id,
  select,
  locked,
}: {
  g: Agenda
  id: string
  select: (id: string) => void
  locked: boolean
}) {
  const [query, setQuery] = useState(''),
    [quick, setQuick] = useState(false),
    [error, setError] = useState('')
  const options = g.s.patients.filter(
    (p) => p.active && normalize([p.name, p.phone, p.cpf].join(' ')).includes(normalize(query)),
  )
  function choose(value: string) {
    select(value)
    setQuery('')
    setQuick(false)
  }
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <b>Paciente</b>
        {g.office && !locked && (
          <button type="button" className="btn" onClick={() => setQuick(!quick)}>
            <Plus strokeWidth={1.75} />
            {quick ? 'Voltar à busca' : 'Cadastro rápido'}
          </button>
        )}
      </div>
      {quick ? (
        <form
          className="space-y-2 rounded-lg border bg-zinc-50 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget),
              read = (key: string) => String(data.get(key) ?? '')
            const result = g.store.quickCreatePatient({
              name: read('name'),
              phone: read('phone'),
              cpf: read('cpf'),
              insuranceName: read('insurance'),
              anamnesisAlertLabel: read('alert'),
              anamnesisAlertSeverity: read('severity') === 'critico' ? 'critico' : 'atencao',
            })
            if (result.id) {
              choose(result.id)
              setError('')
            } else setError(result.error ?? 'Revise os dados.')
          }}
        >
          <label>
            Nome completo
            <input required name="name" autoFocus />
          </label>
          <div className="fields">
            <label>
              Telefone com DDD
              <input type="tel" name="phone" required />
            </label>
            <label>
              CPF
              <input name="cpf" />
            </label>
            <label>
              Convênio
              <input name="insurance" placeholder="Particular" />
            </label>
          </div>
          <div className="fields">
            <label>
              Alerta de anamnese
              <input name="alert" />
            </label>
            <label>
              Gravidade
              <select name="severity">
                <option value="atencao">Atenção</option>
                <option value="critico">Crítico</option>
              </select>
            </label>
          </div>
          {error && <p className="alert critico">{error}</p>}
          <button className="btn primary">Cadastrar paciente</button>
        </form>
      ) : (
        <>
          {!locked && (
            <input
              aria-label="Buscar paciente"
              type="search"
              placeholder="Buscar por nome, CPF ou telefone"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                select('')
              }}
            />
          )}
          <select
            required
            form="visit"
            aria-label="Paciente"
            disabled={locked}
            value={id}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">{options.length ? 'Selecione o paciente' : 'Nenhum paciente encontrado'}</option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.phone}
              </option>
            ))}
          </select>
        </>
      )}
      <Alerts g={g} id={id} />
    </div>
  )
}
