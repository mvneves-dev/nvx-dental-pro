import { useState, useEffect } from 'react'
import { useDentalStoreV2, type VisitInput } from '../../hooks/useDentalStoreV2'
import { useNotices } from '../ui/InlineToast'
import { addCalendarMonths, localDateISO } from '../../utils/format'
import {
  atNoon,
  buildWhatsAppConfirmUrl,
  monday,
  shiftDay,
  formatDateBR,
  activeVisit,
} from '../../utils/dentalEngine'
import { downloadCsv } from '../../utils/exportCsv'
import type { AppointmentV2, ScheduleBlockV2 } from '../../types/dentalFoundation'
import { modules, modes, statuses, types, type Mode } from './config'
type Panel =
  | { kind: 'visit'; id?: string; initial: Partial<VisitInput>; waitId?: string }
  | { kind: 'block'; initial: Partial<ScheduleBlockV2> }
type Page = (typeof modules)[number]['id']
export type Agenda = ReturnType<typeof useAgenda>
export function useAgenda() {
  const store = useDentalStoreV2(),
    s = store.state,
    toast = useNotices()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const today = localDateISO(now),
    tomorrow = shiftDay(today, 1)
  const [date, setDate] = useState(today),
    [page, setPage] = useState<Page>(s.activeRole === 'clinic_admin' ? 'dashboard' : 'agenda'),
    [mode, setMode] = useState<Mode>('Dia')
  const [panel, setPanel] = useState<Panel>(),
    [palette, setPalette] = useState(false),
    [menu, setMenu] = useState(false)
  const [filter, setFilter] = useState(''),
    [status, setStatus] = useState(''),
    [density, setDensity] = useState<number>(s.clinic.defaultSlotMinutes)
  useEffect(() => setDensity(s.clinic.defaultSlotMinutes), [s.clinic.defaultSlotMinutes])
  const [rail, setRail] = useState(() => window.innerWidth >= 1440),
    [week, setWeek] = useState(false)
  const office = s.activeRole !== 'dentist',
    admin = s.activeRole === 'clinic_admin'
  const pages = modules.filter((m) => admin || m.id !== 'settings'),
    current = pages.find((m) => m.id === page) ?? modules[1]
  const dentists = s.dentists.filter((d) => d.active && (office || d.id === s.activeDentistId))
  const selected = office ? (dentists.some((d) => d.id === filter) ? filter : '') : s.activeDentistId
  const visible = dentists.filter((d) => !selected || d.id === selected)
  const match = (a: { dentistId: string }) => visible.some((d) => d.id === a.dentistId)
  const all = s.appointments
    .filter(match)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
  const day = all.filter((a) => a.date === date)
  const start = monday(date),
    days = Array.from({ length: 7 }, (_, i) => shiftDay(start, i))
  const weekly = mode === 'Semana' || (mode === 'Lista' && week)
  const rows = all.filter(
    (a) =>
      (!status || a.status === status) &&
      (weekly
        ? days.includes(a.date)
        : mode === 'Mês'
          ? a.date.startsWith(date.slice(0, 7))
          : a.date === date),
  )
  const waiting = day
    .filter((a) => a.status === 'sala_espera')
    .sort((a, b) => (a.arrivedAt ?? '').localeCompare(b.arrivedAt ?? ''))
  const queue = s.waitlist
    .filter((w) => !w.dentistId || visible.some((d) => d.id === w.dentistId))
    .sort(
      (a, b) =>
        Number(b.priority === 'urgente') - Number(a.priority === 'urgente') ||
        a.createdAt.localeCompare(b.createdAt),
    )
  const urgent = queue.filter((w) => w.priority === 'urgente').length
  const radar = all.filter(
    (a) => [today, tomorrow].includes(a.date) && a.status === 'agendado' && !a.whatsappConfirmed,
  )
  const patient = (id: string) => s.patients.find((p) => p.id === id)!
  const dentist = (id: string) => s.dentists.find((d) => d.id === id)!
  function whatsapp(a: AppointmentV2) {
    const p = patient(a.patientId)
    return buildWhatsAppConfirmUrl(
      p.phone,
      p.name,
      s.clinic.name,
      a.date,
      a.startTime,
      dentist(a.dentistId).name,
    )
  }
  const [record, setRecord] = useState('')
  const [recordTab, setRecordTab] = useState(0)
  function openRecord(id: string, tab = 0) {
    setRecordTab(tab)
    setPanel(undefined)
    navigate('patients')
    setRecord(id)
  }
  const [lookup, search] = useState('')
  function locate(id: 'lab' | 'finance', code: string) {
    navigate(id)
    search(code)
  }
  function navigate(id: Page) {
    search('')
    setRecord('')
    setPage(id)
    setMenu(false)
    if (window.innerWidth < 1280) setRail(false)
  }
  function open(initial: Partial<VisitInput> = {}, waitId?: string) {
    navigate('agenda')
    setPanel({
      kind: 'visit',
      initial: { dentistId: visible[0]!.id, date, ...initial },
      ...(waitId ? { waitId } : {}),
    })
  }
  function inspect(a: AppointmentV2) {
    clear()
    jump(a.date)
    setPanel({ kind: 'visit', id: a.id, initial: a })
  }
  function block(b?: ScheduleBlockV2) {
    navigate('agenda')
    setPanel({ kind: 'block', initial: b ?? { date, dentistId: visible[0]!.id } })
  }
  function jump(next: string) {
    setDate(next)
    setMode('Dia')
    navigate('agenda')
  }
  function move(n: number) {
    setDate(mode === 'Mês' ? addCalendarMonths(atNoon(date), n) : shiftDay(date, n * (weekly ? 7 : 1)))
  }
  function clear() {
    setFilter('')
    setStatus('')
  }
  function exportRows() {
    downloadCsv(
      'agenda-' + date + '.csv',
      [
        'Código',
        'Data',
        'Hora',
        'Minutos',
        'Paciente',
        'Telefone',
        'Alertas',
        'Pendência',
        'Dentista',
        'Consultório',
        'Procedimento',
        'Tipo',
        'Status',
        'WhatsApp',
      ],
      rows.map((a) => {
        const p = patient(a.patientId)
        return [
          a.code,
          formatDateBR(a.date),
          a.startTime,
          a.durationMinutes,
          p.name,
          p.phone,
          p.anamnesisAlerts.map((x) => x.label).join(', '),
          store.hasPendingBalance(p.id) ? 'Sim' : 'Não',
          dentist(a.dentistId).name,
          a.chairName,
          a.procedureSummary,
          types[a.type],
          statuses[a.status],
          a.whatsappConfirmed ? 'Sim' : 'Não',
        ]
      }),
    )
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (document.querySelector('dialog[open]') && !palette) ||
        panel ||
        menu ||
        (rail && window.innerWidth < 1280)
      )
        return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette(!palette)
        return
      }
      if (
        palette ||
        current.id !== 'agenda' ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]'))
      )
        return
      const m = modes[Number(e.key) - 1]
      if (m) setMode(m)
      else if (e.key.toLowerCase() === 'n') open()
      else if (e.key.toLowerCase() === 't') setDate(today)
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') move(e.key === 'ArrowRight' ? 1 : -1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return {
    s,
    store,
    toast,
    now,
    today,
    tomorrow,
    date,
    setDate,
    pages,
    current,
    mode,
    setMode,
    panel,
    setPanel,
    palette,
    setPalette,
    menu,
    setMenu,
    selected,
    setFilter,
    status,
    setStatus,
    density,
    setDensity,
    rail,
    setRail,
    week,
    setWeek,
    office,
    admin,
    dentists,
    visible,
    all,
    day,
    days,
    rows,
    waiting,
    queue,
    urgent,
    radar,
    patient,
    dentist,
    whatsapp,
    navigate,
    locate,
    lookup,
    record,
    openRecord,
    recordTab,
    open,
    inspect,
    block,
    jump,
    move,
    clear,
    exportRows,
    todayCount: s.appointments.filter((a) => a.date === today && activeVisit(a)).length,
  }
}
