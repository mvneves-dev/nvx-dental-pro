import { printSheet } from '../../utils/dentalEngine'
import { Menu, Search, Printer, Lock, Plus } from 'lucide-react'
import type { Agenda } from '../agenda/useAgenda'
export function TopHeaderV2({ g }: { g: Agenda }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-white px-3 lg:px-5">
      <button className="icon lg:hidden!" aria-label="Abrir menu" onClick={() => g.setMenu(true)}>
        <Menu strokeWidth={1.75} />
      </button>
      <span className="hidden text-zinc-400 xl:inline">{g.current.group}　/</span>
      <h1 className="truncate text-base font-semibold tracking-tight">{g.current.label}</h1>
      <button
        aria-label="Busca rápida"
        className="btn ml-auto text-zinc-500"
        onClick={() => g.setPalette(true)}
      >
        <Search strokeWidth={1.75} />
        <span className="hidden md:inline">Busca rápida</span>
        <kbd className="ml-3 hidden xl:inline">Ctrl K</kbd>
      </button>
      {g.current.id === 'agenda' && (
        <>
          <button title="Imprimir Agenda A4" className="btn" onClick={() => printSheet('agenda')}>
            <Printer strokeWidth={1.75} />
            <span className="hidden xl:inline">Imprimir A4</span>
          </button>
          <button title="Novo bloqueio" className="btn" onClick={() => g.block()}>
            <Lock strokeWidth={1.75} />
            <span className="hidden md:inline">Bloqueio</span>
          </button>
          <button className="btn primary" title="Novo agendamento (N)" onClick={() => g.open()}>
            <Plus strokeWidth={1.75} />
            Novo<span className="hidden sm:inline">Agendamento</span>
          </button>
        </>
      )}
    </header>
  )
}
