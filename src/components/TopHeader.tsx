import { Menu, Plus, Search, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Patient } from '../types/dental'
import { foldText, initials } from '../utils/clinic'

interface TopHeaderProps {
  title: string
  patients: Patient[]
  mobileMenuOpen: boolean
  onMenu: () => void
  onPatient: (patientId: string) => void
  onNewAppointment: () => void
}

export function TopHeader({ title, patients, mobileMenuOpen, onMenu, onPatient, onNewAppointment }: TopHeaderProps) {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const term = foldText(query.trim())
  const digits = term.replace(/\D/g, '')
  const results = term ? patients.filter((patient) => foldText(patient.name).includes(term) ||
    (digits.length > 0 && patient.cpf.replace(/\D/g, '').includes(digits))).slice(0, 6) : []

  function openPatient(patient: Patient) {
    onPatient(patient.id)
    setQuery('')
    setFocused(false)
    input.current?.blur()
  }

  return <header className="top-header">
    <div className="header-title">
      <button type="button" className="icon-button mobile-menu" onClick={onMenu} aria-label="Abrir menu"
        aria-expanded={mobileMenuOpen} aria-controls="sidebar"><Menu size={21} /></button>
      <span>{title}</span>
    </div>
    <div className="header-actions">
      <form className="global-search" role="search" onSubmit={(event) => {
        event.preventDefault()
        if (results[0]) openPatient(results[0])
      }} onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}>
        <Search size={17} aria-hidden="true" />
        <input ref={input} value={query} placeholder="Buscar paciente…" aria-label="Buscar paciente por nome ou CPF"
          onFocus={() => setFocused(true)} onChange={(event) => { setQuery(event.target.value); setFocused(true) }}
          onKeyDown={(event) => { if (event.key === 'Escape') input.current?.blur() }} />
        {query && <button type="button" className="icon-button search-clear" aria-label="Limpar busca"
          onClick={() => { setQuery(''); input.current?.focus() }}><X size={14} /></button>}
        {focused && term && <div className="search-results">
          {results.length === 0 && <p>Nenhum paciente encontrado.</p>}
          {results.map((patient) => <button type="button" key={patient.id} onClick={() => openPatient(patient)}>
            <span className="avatar">{initials(patient.name)}</span>
            <span>{patient.name}<small className="numeric">{patient.cpf}</small></span>
          </button>)}
        </div>}
      </form>
      <button type="button" className="button primary header-new" onClick={onNewAppointment}>
        <Plus size={18} /><span>Novo agendamento</span>
      </button>
    </div>
  </header>
}
