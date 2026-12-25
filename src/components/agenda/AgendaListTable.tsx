import type { Agenda } from './useAgenda'
import { statuses, types, keys } from './config'
import { formatDateBR, calculateEndTime } from '../../utils/dentalEngine'
import { PatientBadges } from './PatientBadges'
export function AgendaListTable({ g }: { g: Agenda }) {
  return (
    <div className="surface flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex items-center justify-between border-b p-2">
        <span className="ml-2 font-mono text-xs">{g.rows.length} consultas</span>
        <div className="segments">
          {['Dia', 'Semana'].map((x, i) => (
            <button key={x} aria-pressed={g.week === !!i} onClick={() => g.setWeek(!!i)}>
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-auto">
        <table>
          <thead>
            <tr>
              {[
                'Código',
                'Data e hora',
                'Paciente',
                'Dentista',
                'Procedimento',
                'Status',
                'WhatsApp',
                'Ações',
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.rows.map((a) => (
              <tr key={a.id}>
                <td className="font-mono text-xs">{a.code}</td>
                <td className="font-mono text-xs">
                  {formatDateBR(a.date)}
                  <small>
                    {a.startTime} · {a.durationMinutes} min
                  </small>
                </td>
                <td className="font-medium">
                  {g.patient(a.patientId).name} <PatientBadges g={g} a={a} />
                </td>
                <td>
                  {g.dentist(a.dentistId).name}
                  <small>{a.chairName}</small>
                </td>
                <td>
                  {a.procedureSummary}
                  <small>{types[a.type]}</small>
                </td>
                <td data-status={a.status}>
                  <select
                    className="status"
                    aria-label="Status da consulta"
                    value={a.status}
                    onChange={(e) => {
                      const status = keys(statuses).find((k) => k === e.target.value)
                      if (status)
                        g.toast.report(g.store.updateAppointmentStatus(a.id, status), 'Status atualizado.')
                    }}
                  >
                    {keys(statuses).map((k) => (
                      <option key={k} value={k}>
                        {statuses[k]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <button
                    className="btn"
                    title={a.whatsappConfirmed ? 'Remover confirmação' : 'Confirmar pelo WhatsApp'}
                    onClick={() =>
                      g.toast.report(g.store.toggleWhatsappConfirmed(a.id), 'Confirmação atualizada.')
                    }
                  >
                    {a.whatsappConfirmed ? 'Confirmado' : 'Confirmar'}
                  </button>
                </td>
                <td>
                  <button className="btn" onClick={() => g.inspect(a)}>
                    Abrir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!g.rows.length && (
          <div className="empty">
            Nenhuma consulta neste período.{' '}
            <button className="btn" onClick={() => g.open()}>
              Novo agendamento
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
export function PrintAgenda({ g }: { g: Agenda }) {
  return (
    <section id="printable-agenda-sheet" className="print-only">
      <h1>
        {g.s.clinic.name} · {g.s.clinic.croClinic}
      </h1>
      <p>
        Agenda de {formatDateBR(g.date)} · {g.visible.map((d) => d.name).join(', ')}
      </p>
      <table>
        <thead>
          <tr>
            <th>Horário</th>
            <th>Paciente / Telefone</th>
            <th>Dentista / Consultório</th>
            <th>Procedimento</th>
            <th>Alertas clínicos</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {g.day.map((a) => {
            const p = g.patient(a.patientId)
            return (
              <tr key={a.id}>
                <td className="font-mono">
                  {a.startTime}–{calculateEndTime(a.startTime, a.durationMinutes)}
                </td>
                <td>
                  {p.name}
                  <br />
                  {p.phone}
                </td>
                <td>
                  {g.dentist(a.dentistId).name}
                  <br />
                  {a.chairName}
                </td>
                <td>{a.procedureSummary}</td>
                <td>{p.anamnesisAlerts.map((x) => x.label).join(', ') || '—'}</td>
                <td>{statuses[a.status]}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
