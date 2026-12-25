import { useState } from 'react'
import { ArrowLeft, Printer, TriangleAlert } from 'lucide-react'
import { PatientFormDrawer, type Context } from '../PatientFormDrawer'
import { Contact, Schedule } from '../PatientsDirectoryView'
import { calculateAge } from '../../../utils/format'
import { OdontogramTab } from './OdontogramTab'
import { TreatmentPlansTab } from './TreatmentPlansTab'
import { AnamnesisTab } from './AnamnesisTab'
import { ClinicalNotesTab } from './ClinicalNotesTab'
import { ClinicalDocumentsTab } from './ClinicalDocumentsTab'
import { PatientHistoryFinanceTab } from './PatientHistoryFinanceTab'
import type { TreatmentItemV2 } from '../../../types/dentalFoundation'
export type Target = Pick<TreatmentItemV2, 'toothNumber' | 'faces'>
export function PatientRecordView({ g, p }: Context) {
  const [tab, set] = useState(g.recordTab),
    [edit, open] = useState(false),
    [target, send] = useState<Target>(),
    [proposal, print] = useState('')
  const alerts = p.anamnesisAlerts,
    counts = [
      0,
      g.s.treatmentPlans.filter((t) => t.patientId === p.id).length,
      alerts.length,
      g.s.clinicalNotes.filter((t) => t.patientId === p.id).length,
    ]
  const ctx = { g, p }
  function go(i: number) {
    set(i)
    send(undefined)
    print('')
  }
  return (
    <main className="clinic">
      <section className="surface">
        <div className="bar px-4 pt-3">
          <button className="bar text-xs text-zinc-500" onClick={() => g.navigate('patients')}>
            <ArrowLeft strokeWidth={1.75} />
            Voltar para pacientes
          </button>
          <div className="ml-auto" />
          {g.office && (
            <button className="btn" onClick={() => open(true)}>
              Editar cadastro
            </button>
          )}
          <button className="btn" onClick={() => go(4)}>
            <Printer strokeWidth={1.75} />
            Imprimir documentos A4
          </button>
          <Schedule {...ctx} />
        </div>
        <div className="bar p-4">
          <b className="grid size-10 place-items-center rounded-full bg-zinc-100">
            {p.name
              .split(' ')
              .map((x) => x[0])
              .join('')
              .slice(0, 2)}
          </b>
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              {p.name} <small className="font-mono">{p.code}</small>
            </h2>
            <div className="bar text-xs text-zinc-500">
              <span className="font-mono">
                {p.birthDate ? calculateAge(p.birthDate) + ' anos · ' : ''}
                {p.cpf}
              </span>
              {p.insuranceName} ·{' '}
              {g.s.dentists.find((d) => d.id === p.preferredDentistId)?.name ?? 'Sem preferência'}
              <Contact {...ctx} />
            </div>
          </div>
        </div>
        {!!alerts.length && (
          <div
            className={
              'alert bar mx-4 mb-2 ' + (alerts.some((a) => a.severity === 'critico') ? 'critico' : 'atencao')
            }
          >
            <TriangleAlert strokeWidth={1.75} />
            {alerts.map((a) => (
              <span key={a.id}>
                {a.label} {a.details}
              </span>
            ))}
          </div>
        )}
        <nav className="flex overflow-auto border-t px-2">
          {[
            'Odontograma FDI',
            'Planos & Orçamentos',
            'Anamnese & Alergias',
            'Evolução Clínica',
            'Documentos A4',
            'Consultas & Financeiro',
          ].map((x, i) => (
            <button
              key={x}
              className={
                'shrink-0 border-b-2 px-3 py-3 text-xs font-medium ' +
                (i === tab ? 'border-zinc-900' : 'border-transparent text-zinc-500')
              }
              onClick={() => go(i)}
            >
              {x} {!!counts[i] && <span className="count">{counts[i]}</span>}
            </button>
          ))}
        </nav>
      </section>
      <div key={tab} className="space-y-3">
        {tab === 0 ? (
          <OdontogramTab
            {...ctx}
            quote={(t) => {
              send(t)
              set(1)
            }}
          />
        ) : tab === 1 ? (
          <TreatmentPlansTab
            {...ctx}
            target={target}
            print={(id) => {
              print(id)
              set(4)
            }}
          />
        ) : tab === 2 ? (
          <AnamnesisTab {...ctx} />
        ) : tab === 3 ? (
          <ClinicalNotesTab {...ctx} />
        ) : tab === 4 ? (
          <ClinicalDocumentsTab {...ctx} proposal={proposal} />
        ) : (
          <PatientHistoryFinanceTab {...ctx} />
        )}
      </div>
      {edit && <PatientFormDrawer {...ctx} close={() => open(false)} />}
    </main>
  )
}
