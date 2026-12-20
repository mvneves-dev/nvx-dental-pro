import { X } from 'lucide-react'
import { useState } from 'react'
import { useDentalStore } from './hooks/useDentalStore'
import type { AccessRole, Appointment } from './types/dental'
import { AgendaDialog } from './components/AgendaDialog'
import type { AgendaModal } from './components/AgendaDialog'
import { AgendaView } from './components/AgendaView'
import { DashboardView } from './components/DashboardView'
import { canNavigate, navigation, Sidebar } from './components/Sidebar'
import type { View } from './components/Sidebar'
import { TopHeader } from './components/TopHeader'
import { PatientsView } from './components/patients/PatientsView'
import { CrmView } from './components/crm/CrmView'
import { FinancialView } from './components/financial/FinancialView'
import { InventoryView } from './components/inventory/InventoryView'
import { SettingsView } from './components/settings/SettingsView'
import { inventoryAlerts, sessionDentist } from './utils/clinic'
import { localDateISO } from './utils/format'
import './app.css'

export default function App() {
  const store = useDentalStore()
  const { state } = store
  const today = localDateISO(new Date())
  const [requestedView, setRequestedView] = useState<View>('dashboard')
  const [date, setDate] = useState(today)
  const [waitlistOpen, setWaitlistOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [patientId, setPatientId] = useState<string>()
  const [modal, setModal] = useState<AgendaModal>()
  const [notice, setNotice] = useState('')
  const view = canNavigate(requestedView, state.activeRole) ? requestedView : 'dashboard'
  const title = navigation.find((item) => item.id === view)?.label ?? 'Dashboard'

  function navigate(next: View) {
    if (!canNavigate(next, state.activeRole)) return
    setRequestedView(next)
    setMobileMenuOpen(false)
    if (next === 'patients') setPatientId(undefined)
  }

  function openPatient(id: string) {
    navigate('patients')
    setPatientId(id)
  }

  function changeRole(role: AccessRole) {
    const result = store.setActiveRole(role)
    if (!result.ok) setNotice(result.error)
    else if (!canNavigate(view, role)) setRequestedView('dashboard')
  }

  function changeStatus(id: string, status: Appointment['status']) {
    const result = store.setAppointmentStatus(id, status)
    setNotice(result.ok ? '' : result.error)
  }

  return <div className="app-shell">
    <Sidebar view={view} role={state.activeRole} open={mobileMenuOpen} clinicName={state.clinic.name}
      dentists={state.dentists} dentistId={sessionDentist(state)?.id} onDentistChange={(id) => {
        const result = store.setActiveDentist(id)
        setNotice(result.ok ? '' : result.error)
      }}
      appointmentsToday={state.appointments.filter((appointment) => appointment.date === today && appointment.status !== 'cancelado').length}
      lowStock={inventoryAlerts(state, today).low.length} onNavigate={navigate} onRoleChange={changeRole} onClose={() => setMobileMenuOpen(false)} />
    <div className="app-body">
      <TopHeader title={title} patients={state.patients} onPatient={openPatient}
        mobileMenuOpen={mobileMenuOpen} onMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
        onNewAppointment={() => setModal({ type: 'appointment', date: view === 'agenda' ? date : today })} />
      <main className="main-content">
        {view === 'dashboard' && <DashboardView state={state} today={today} onPatient={openPatient}
          onAgenda={(waitlist) => { setDate(today); setWaitlistOpen(Boolean(waitlist)); navigate('agenda') }}
          onInventory={() => navigate('inventory')} onStatus={changeStatus} />}
        {view === 'agenda' && <AgendaView state={state} date={date} today={today} waitlistOpen={waitlistOpen}
          onDate={setDate} onWaitlist={setWaitlistOpen} onModal={setModal} onPatient={openPatient} onStatus={changeStatus} />}
        {view === 'patients' && <PatientsView store={store} patientId={patientId} onPatient={openPatient} onBack={() => setPatientId(undefined)} />}
        {view === 'crm' && <CrmView key={state.activeRole} store={store} today={today} onPatient={openPatient} />}
        {view === 'finance' && <FinancialView key={state.activeRole} store={store} today={today} onPatient={openPatient} />}
        {view === 'inventory' && <InventoryView key={state.activeRole} store={store} today={today} />}
        {view === 'settings' && <SettingsView key={state.activeRole} store={store} today={today} />}
      </main>
    </div>
    {modal && <AgendaDialog modal={modal} store={store} onClose={() => setModal(undefined)} />}
    {notice && <div className="toast" role="alert"><span>{notice}</span>
      <button type="button" className="icon-button" aria-label="Dispensar aviso" onClick={() => setNotice('')}><X size={17} /></button>
    </div>}
  </div>
}
