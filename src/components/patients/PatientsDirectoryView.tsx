import { useState } from 'react'
import { Download, Plus, MessageCircle } from 'lucide-react'
import { PatientFormDrawer, type Context } from './PatientFormDrawer'
import { normalize } from '../agenda/config'
import { calculateAge } from '../../utils/format'
import {
  calculateRecallDuePatients,
  getPatientPendingBalance,
  formatBRL,
  formatDateBR,
  buildWhatsAppRecallUrl,
} from '../../utils/dentalEngine'
import { downloadCsv } from '../../utils/exportCsv'
export function Contact({ g, p }: Context) {
  return (
    <a
      className="inline-flex items-center gap-1 font-mono text-xs hover:underline"
      onClick={(e) => e.stopPropagation()}
      href={buildWhatsAppRecallUrl(p.phone, p.name, g.s.clinic.name)}
      target="_blank"
      rel="noreferrer"
    >
      {p.phone}
      <MessageCircle strokeWidth={1.75} />
    </a>
  )
}
export function Schedule({ g, p }: Context) {
  return p.active ? (
    <button
      className="btn primary"
      onClick={() =>
        g.open({
          patientId: p.id,
          date: g.today,
          ...(g.office && g.dentists.some((d) => d.id === p.preferredDentistId)
            ? { dentistId: p.preferredDentistId! }
            : {}),
        })
      }
    >
      <Plus strokeWidth={1.75} />
      Agendar consulta
    </button>
  ) : (
    <small>Cadastro inativo</small>
  )
}
export function Metrics({ rows }: { rows: [string, string | number, string?][] }) {
  return (
    <div className="surface grid grid-cols-2 divide-x lg:grid-cols-4">
      {rows.map(([label, n, hint]) => (
        <div className="px-4 py-3" key={label}>
          <small>{label}</small>
          <div className="font-mono text-lg font-semibold tracking-tight">
            {n} <small className="font-normal">{hint}</small>
          </div>
        </div>
      ))}
    </div>
  )
}
const initial = {
  q: '',
  insurance: '',
  dentist: '',
  status: 'Ativos',
  alerts: false,
  due: false,
  balance: false,
}
export function PatientsDirectoryView({ g }: { g: Context['g'] }) {
  const [f, set] = useState(initial),
    [edit, open] = useState('')
  const all = g.s.patients,
    active = all.filter((p) => p.active),
    due = new Set(
      calculateRecallDuePatients(all)
        .filter((p) => p.nextRecallDate! < g.today)
        .map((p) => p.id),
    ),
    balance = (id: string) => getPatientPendingBalance(id, g.s.transactions)
  const rows = all
    .filter(
      (p) =>
        (f.status === 'Todos' || p.active === (f.status === 'Ativos')) &&
        (!f.insurance || p.insuranceName === f.insurance) &&
        (!f.dentist || p.preferredDentistId === f.dentist) &&
        (!f.alerts || p.anamnesisAlerts.length) &&
        (!f.due || due.has(p.id)) &&
        (!f.balance || balance(p.id) > 0) &&
        normalize(
          [p.name, p.code, p.phone, p.cpf, p.phone.replace(/\D/g, ''), p.cpf.replace(/\D/g, '')].join(' '),
        ).includes(normalize(f.q.trim())),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
  return (
    <main className="clinic">
      <Metrics
        rows={[
          [
            'Pacientes ativos',
            active.length + ' / ' + all.length,
            all.filter((p) => p.createdAt.startsWith(g.today.slice(0, 7))).length + ' novos no mês',
          ],
          [
            'Alertas clínicos críticos',
            all.filter((p) => p.anamnesisAlerts.some((a) => a.severity === 'critico')).length,
            all.filter((p) => p.anamnesisAlerts.length).length + ' com alertas',
          ],
          ['Recall vencido', due.size],
          g.office
            ? [
                'Pendências financeiras',
                all.filter((p) => balance(p.id) > 0).length,
                formatBRL(all.reduce((s, p) => s + balance(p.id), 0)),
              ]
            : [
                'Meus pacientes em tratamento',
                new Set(
                  g.s.treatmentPlans
                    .filter(
                      (t) =>
                        ['aprovado', 'em_andamento'].includes(t.status) &&
                        t.items.some((i) => i.dentistId === g.s.activeDentistId),
                    )
                    .map((t) => t.patientId),
                ).size,
              ],
        ]}
      />
      <div className="bar">
        <input
          type="search"
          className="w-64"
          placeholder="Nome, código, CPF ou telefone"
          value={f.q}
          onChange={(e) => set({ ...f, q: e.target.value })}
        />
        <select value={f.insurance} onChange={(e) => set({ ...f, insurance: e.target.value })}>
          <option value="">Todos os convênios</option>
          {[...new Set(all.map((p) => p.insuranceName))].filter(Boolean).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select value={f.dentist} onChange={(e) => set({ ...f, dentist: e.target.value })}>
          <option value="">Dentista preferencial</option>
          {g.s.dentists.map((d) => (
            <option value={d.id} key={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select value={f.status} onChange={(e) => set({ ...f, status: e.target.value })}>
          <option>Ativos</option>
          <option>Inativos</option>
          <option>Todos</option>
        </select>
        <button
          className="btn ml-auto"
          onClick={() =>
            downloadCsv(
              'pacientes.csv',
              [
                'Código',
                'Paciente',
                'CPF',
                'Telefone',
                'Convênio',
                'Última visita',
                'Recall',
                ...(g.office ? ['Saldo'] : []),
              ],
              rows.map((p) => [
                p.code,
                p.name,
                p.cpf,
                p.phone,
                p.insuranceName,
                p.lastVisitDate,
                p.nextRecallDate,
                ...(g.office ? [balance(p.id)] : []),
              ]),
            )
          }
        >
          <Download strokeWidth={1.75} />
          Exportar CSV
        </button>
        {g.office && (
          <button className="btn primary" onClick={() => open('new')}>
            <Plus strokeWidth={1.75} />
            Novo paciente
          </button>
        )}
      </div>
      <div className="bar">
        {(['alerts', 'due', 'balance'] as const).map((k) =>
          k === 'balance' && !g.office ? null : (
            <button key={k} className="btn" aria-pressed={f[k]} onClick={() => set({ ...f, [k]: !f[k] })}>
              {{ alerts: 'Com alerta clínico', due: 'Recall vencido', balance: 'Com pendência' }[k]}
            </button>
          ),
        )}
        <small className="ml-auto font-mono">{rows.length} registros</small>
      </div>
      <div className="surface min-h-64 overflow-auto">
        <table>
          <thead>
            <tr>
              <th>Código</th>
              <th>Paciente</th>
              <th>Contato</th>
              <th>Convênio</th>
              <th>Última visita / Recall</th>
              {g.office && <th>Saldo pendente</th>}
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr className="group cursor-pointer" key={p.id} onClick={() => g.openRecord(p.id)}>
                <td className="font-mono text-xs">{p.code}</td>
                <td>
                  <b>{p.name}</b>{' '}
                  <span className="text-xs text-zinc-500">
                    {p.birthDate ? calculateAge(p.birthDate) + ' anos' : ''}
                  </span>
                  {p.anamnesisAlerts.map((a) => (
                    <div key={a.id} className={'mt-1 w-fit rounded px-1 text-[11px] ' + a.severity}>
                      {a.label}
                    </div>
                  ))}
                </td>
                <td>
                  <Contact g={g} p={p} />
                </td>
                <td>{p.insuranceName}</td>
                <td className="font-mono text-xs">
                  {p.lastVisitDate ? formatDateBR(p.lastVisitDate) : '—'}
                  <small className={due.has(p.id) ? 'text-amber-700' : ''}>
                    {p.nextRecallDate ? formatDateBR(p.nextRecallDate) : '—'}
                  </small>
                </td>
                {g.office && <td className="font-mono">{formatBRL(balance(p.id))}</td>}
                <td onClick={(e) => e.stopPropagation()}>
                  <div className="flex gap-1 lg:opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                    <button className="btn" onClick={() => g.openRecord(p.id)}>
                      Abrir prontuário
                    </button>
                    <Schedule g={g} p={p} />
                    {g.office && (
                      <button className="btn" onClick={() => open(p.id)}>
                        Editar
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="empty">
            Nenhum paciente encontrado.{' '}
            <button className="btn" onClick={() => set(initial)}>
              Limpar filtros
            </button>
          </p>
        )}
      </div>
      {edit && <PatientFormDrawer g={g} p={all.find((x) => x.id === edit)} close={() => open('')} />}
    </main>
  )
}
