import { lazy, Suspense } from 'react'
import { PatientsDirectoryView } from './components/patients/PatientsDirectoryView'
import { PatientRecordView } from './components/patients/record/PatientRecordView'
import { useAgenda } from './components/agenda/useAgenda'
import { AgendaKpiStrip } from './components/agenda/AgendaKpiStrip'
import { AgendaToolbar } from './components/agenda/AgendaToolbar'
import { AgendaTimeGrid } from './components/agenda/AgendaTimeGrid'
import { AgendaMonthView } from './components/agenda/AgendaMonthView'
import { AgendaListTable, PrintAgenda } from './components/agenda/AgendaListTable'
import { AgendaOperationalRail } from './components/agenda/AgendaOperationalRail'
import { AppointmentDrawerV2 } from './components/agenda/AppointmentDrawerV2'
import { ScheduleBlockDrawer } from './components/agenda/ScheduleBlockDrawer'
import { CommandPalette } from './components/ui/CommandPalette'
import { InlineToast } from './components/ui/InlineToast'
import { SidebarV2 } from './components/layout/SidebarV2'
import { TopHeaderV2 } from './components/layout/TopHeaderV2'

const Finance = lazy(() => import('./components/finance/FinancePayoutsView'))
const Dashboard = lazy(() => import('./components/dashboard/DashboardViewV2'))
const Settings = lazy(() => import('./components/settings/SettingsViewV2'))
const Lab = lazy(() => import('./components/prosthetics/ProstheticsRecallView'))
export default function App() {
  const g = useAgenda()

  return (
    <>
      <div className="workspace flex h-dvh overflow-hidden">
        <SidebarV2 g={g} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopHeaderV2 g={g} />
          {g.current.id === 'patients' ? (
            g.record ? (
              <PatientRecordView key={g.record} g={g} p={g.patient(g.record)} />
            ) : (
              <PatientsDirectoryView g={g} />
            )
          ) : g.current.id === 'agenda' ? (
            <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 xl:p-4">
              <AgendaKpiStrip g={g} />
              <AgendaToolbar g={g} />
              <div className="flex min-h-80 flex-1 gap-3">
                {g.mode === 'Mês' ? (
                  <AgendaMonthView g={g} />
                ) : g.mode === 'Lista' ? (
                  <AgendaListTable g={g} />
                ) : (
                  <AgendaTimeGrid g={g} />
                )}
                {g.rail && <AgendaOperationalRail g={g} />}
              </div>
            </main>
          ) : (
            <Suspense
              key={g.s.activeRole + g.s.activeDentistId + g.current.id}
              fallback={
                <p className="empty" role="status">
                  Carregando…
                </p>
              }
            >
              {g.current.id === 'finance' ? (
                <Finance g={g} />
              ) : g.current.id === 'lab' ? (
                <Lab g={g} />
              ) : g.current.id === 'settings' && g.admin ? (
                <Settings g={g} />
              ) : (
                <Dashboard g={g} />
              )}
            </Suspense>
          )}
        </div>
        {g.palette && <CommandPalette g={g} />}
        {g.panel?.kind === 'visit' && <AppointmentDrawerV2 key={g.panel.id ?? 'new'} panel={g.panel} g={g} />}
        {g.panel?.kind === 'block' && <ScheduleBlockDrawer initial={g.panel.initial} g={g} />}
        <InlineToast {...g.toast} />
      </div>
      {g.current.id === 'agenda' && <PrintAgenda g={g} />}
    </>
  )
}
