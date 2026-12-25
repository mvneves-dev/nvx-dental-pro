import { CalendarDays, LayoutDashboard, ContactRound, FlaskConical, Wallet, Settings2 } from 'lucide-react'
import type {
  AppointmentStatusV2,
  AppointmentTypeV2,
  ScheduleBlockV2,
  UserRole,
} from '../../types/dentalFoundation'
export const modules = [
  { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard, group: 'Clínica' },
  { id: 'agenda', label: 'Agenda Inteligente', icon: CalendarDays, group: 'Clínica' },
  { id: 'patients', label: 'Pacientes & Prontuário', icon: ContactRound, group: 'Clínica' },
  { id: 'lab', label: 'Prótese & Recall', icon: FlaskConical, group: 'Clínica' },
  { id: 'finance', label: 'Financeiro & Repasses', icon: Wallet, group: 'Gestão' },
  { id: 'settings', label: 'Configurações & Backup', icon: Settings2, group: 'Gestão' },
] as const
export const roles: Record<UserRole, string> = {
  clinic_admin: 'Administrador',
  dentist: 'Dentista',
  reception: 'Recepção',
}
export const modes = ['Dia', 'Semana', 'Mês', 'Lista'] as const
export type Mode = (typeof modes)[number]
export const statuses: Record<AppointmentStatusV2, string> = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  sala_espera: 'Sala de espera',
  em_atendimento: 'Em atendimento',
  finalizado: 'Finalizado',
  faltou: 'Faltou',
  desmarcou: 'Desmarcou',
}
export const types: Record<AppointmentTypeV2, string> = {
  avaliacao: 'Avaliação',
  procedimento: 'Procedimento',
  retorno: 'Retorno',
  urgencia: 'Urgência',
  ortodontia: 'Ortodontia',
}
export const categories: Record<ScheduleBlockV2['category'], string> = {
  almoco: 'Almoço',
  reuniao: 'Reunião',
  manutencao: 'Manutenção',
  folga: 'Folga',
}
export const steps = ['agendado', 'confirmado', 'sala_espera', 'em_atendimento', 'finalizado'] as const
export const advance: Partial<Record<AppointmentStatusV2, [AppointmentStatusV2, string]>> = {
  agendado: ['confirmado', 'Confirmar'],
  confirmado: ['sala_espera', 'Check-in'],
  sala_espera: ['em_atendimento', 'Atender'],
  em_atendimento: ['finalizado', 'Finalizar'],
}
export const keys = <T extends object>(obj: T) => Object.keys(obj) as Array<keyof T & string>
export const percent = (n: number) => n.toLocaleString('pt-BR') + '%'
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
export const elapsed = (stamp?: string) =>
  stamp ? Math.max(0, Math.floor((Date.now() - Date.parse(stamp)) / 60000)) : 0
export const urgency = (minutes: number) =>
  minutes >= 30 ? 'text-red-600' : minutes >= 15 ? 'text-amber-600' : 'text-zinc-600'
export const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const durations = [15, 30, 45, 60, 90, 120]
