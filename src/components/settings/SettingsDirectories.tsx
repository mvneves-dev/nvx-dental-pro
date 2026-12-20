import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { Dentist, ProcedureCatalogItem } from '../../types/dental'
import { foldText } from '../../utils/clinic'
import { formatBRL } from '../../utils/format'
import { Feedback } from '../operationsUI'
import { DialogActions, Field, PatientDialog, Report, formText } from '../patients/patientUI'
import type { PatientStore } from '../patients/patientUI'

const procedureCategories = ['Preventivo', 'Restaurador', 'Endodontia', 'Cirurgia', 'Ortodontia', 'Prótese', 'Estética'] as const

function DentistEditor({ store, dentist, onClose }: {
  store: PatientStore; dentist: Dentist | undefined; onClose: () => void
}) {
  const [error, setError] = useState('')
  return <PatientDialog title={dentist ? 'Editar dentista' : 'Adicionar dentista'} onClose={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const result = store.saveDentist({
        name: formText(data, 'name'), cro: formText(data, 'cro'), specialty: formText(data, 'specialty'),
        phone: formText(data, 'phone'), email: formText(data, 'email'), color: formText(data, 'color'),
        commissionPercent: Number(formText(data, 'commission')),
      }, dentist?.id)
      if (result.ok) onClose()
      else setError(result.error)
    }}>
      <Report error={error} />
      <div className="form-grid">
        <Field label="Nome completo" wide><input name="name" defaultValue={dentist?.name} required /></Field>
        <Field label="CRO"><input name="cro" className="numeric" defaultValue={dentist?.cro} required /></Field>
        <Field label="Especialidade"><input name="specialty" defaultValue={dentist?.specialty} required /></Field>
        <Field label="Telefone"><input name="phone" type="tel" className="numeric" defaultValue={dentist?.phone} /></Field>
        <Field label="E-mail"><input name="email" type="email" defaultValue={dentist?.email} /></Field>
        <Field label="Cor na agenda"><input name="color" type="color" defaultValue={dentist?.color || '#0d9488'} /></Field>
        <Field label="Comissão (%)"><input name="commission" type="number" className="numeric" min="0" max="100" step="0.01" defaultValue={dentist?.commissionPercent ?? 0} required /></Field>
      </div>
      <DialogActions onClose={onClose} />
    </form>
  </PatientDialog>
}

function ProcedureEditor({ store, procedure, onClose }: {
  store: PatientStore; procedure: ProcedureCatalogItem | undefined; onClose: () => void
}) {
  const [error, setError] = useState('')
  return <PatientDialog title={procedure ? 'Editar procedimento' : 'Adicionar procedimento'} onClose={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const result = store.saveProcedure({
        code: formText(data, 'code'), name: formText(data, 'name'),
        category: formText(data, 'category') as ProcedureCatalogItem['category'],
        defaultPrice: Number(formText(data, 'price')), durationMinutes: Number(formText(data, 'duration')),
      }, procedure?.id)
      if (result.ok) onClose()
      else setError(result.error)
    }}>
      <Report error={error} />
      <div className="form-grid">
        <Field label="Nome do procedimento" wide><input name="name" defaultValue={procedure?.name} required /></Field>
        <Field label="Código"><input name="code" className="numeric" defaultValue={procedure?.code} required /></Field>
        <Field label="Categoria"><select name="category" defaultValue={procedure?.category ?? procedureCategories[0]}>
          {procedureCategories.map((category) => <option key={category}>{category}</option>)}</select></Field>
        <Field label="Preço padrão (R$)"><input name="price" className="numeric" type="number" min="0" step="0.01" defaultValue={procedure?.defaultPrice ?? 0} required /></Field>
        <Field label="Duração (minutos)"><input name="duration" className="numeric" type="number" min="1" step="1" defaultValue={procedure?.durationMinutes ?? 30} required /></Field>
      </div>
      <DialogActions onClose={onClose} />
    </form>
  </PatientDialog>
}

export function DentistDirectory({ store, admin }: { store: PatientStore; admin: boolean }) {
  const [editor, setEditor] = useState<{ dentist?: Dentist }>()
  const dentists = [...store.state.dentists].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Equipe de dentistas</h2><p>Dados profissionais e identificação na agenda.</p></div>
      {admin && <button className="button primary" type="button" onClick={() => setEditor({})}><Plus size={16} /> Adicionar dentista</button>}</div>
    {!dentists.length ? <p className="empty-copy">Nenhum dentista cadastrado.</p> : <div className="patient-table-wrap ops-table"><table className="patient-table">
      <thead><tr><th>Dentista</th><th>CRO</th><th>Especialidade</th><th>Contato</th>{admin && <><th>Comissão</th><th>Ações</th></>}</tr></thead>
      <tbody>{dentists.map((dentist) => <tr key={dentist.id}>
        <td><span className="team-color" style={{ backgroundColor: dentist.color }} /><strong>{dentist.name}</strong></td>
        <td className="numeric">{dentist.cro}</td><td>{dentist.specialty}</td>
        <td><span className="numeric">{dentist.phone || '—'}</span><small className="cell-detail">{dentist.email}</small></td>
        {admin && <><td className="numeric">{dentist.commissionPercent}%</td>
          <td><button className="text-button" type="button" onClick={() => setEditor({ dentist })}><Pencil size={15} /> Editar</button></td></>}
      </tr>)}</tbody></table></div>}
    {admin && editor && <DentistEditor dentist={editor.dentist} store={store} onClose={() => setEditor(undefined)} />}
  </section>
}

export function ProcedureDirectory({ store, admin }: { store: PatientStore; admin: boolean }) {
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState<{ procedure?: ProcedureCatalogItem }>()
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const procedures = store.state.procedures.filter((entry) => (!category || category === entry.category) &&
    foldText(entry.code + ' ' + entry.name).includes(foldText(query.trim()))).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Catálogo de procedimentos</h2><p>Preços e durações padrão para novos atendimentos e orçamentos.</p></div>
      {admin && <button className="button primary" type="button" onClick={() => setEditor({})}><Plus size={16} /> Adicionar procedimento</button>}</div>
    <Feedback error={error} success={success} />
    <div className="patient-filters"><label className="directory-search"><Search size={16} /><input placeholder="Buscar nome ou código"
      aria-label="Buscar procedimento" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <select className="compact-field" aria-label="Categoria de procedimento" value={category} onChange={(event) => setCategory(event.target.value)}>
        <option value="">Todas as categorias</option>{procedureCategories.map((name) => <option key={name}>{name}</option>)}</select></div>
    {!procedures.length ? <p className="empty-copy">Nenhum procedimento corresponde aos filtros.</p> : <div className="patient-table-wrap">
      <table className="patient-table"><thead><tr><th>Código</th><th>Procedimento</th><th>Categoria</th><th>Preço padrão</th><th>Duração</th>{admin && <th>Ações</th>}</tr></thead>
        <tbody>{procedures.map((procedure) => <tr key={procedure.id}>
          <td className="numeric">{procedure.code}</td><td><strong>{procedure.name}</strong></td><td>{procedure.category}</td>
          <td className="numeric">{formatBRL(procedure.defaultPrice)}</td><td className="numeric">{procedure.durationMinutes} min</td>
          {admin && <td><div className="inline-actions"><button className="text-button" type="button" onClick={() => setEditor({ procedure })}><Pencil size={15} /> Editar</button>
            <button className="icon-button" type="button" aria-label={'Remover ' + procedure.name} onClick={() => {
              if (!window.confirm('Remover este procedimento do catálogo?')) return
              const result = store.deleteProcedure(procedure.id)
              setError(result.ok ? '' : result.error)
              setSuccess(result.ok ? 'Procedimento removido.' : '')
            }}><Trash2 size={15} /></button></div></td>}
        </tr>)}</tbody></table></div>}
    {admin && editor && <ProcedureEditor store={store} procedure={editor.procedure} onClose={() => setEditor(undefined)} />}
  </section>
}
