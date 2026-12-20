import { Save } from 'lucide-react'
import { useState } from 'react'
import { Feedback, ModuleTabs, ReadOnlyNotice } from '../operationsUI'
import { Field, formText } from '../patients/patientUI'
import type { PatientStore } from '../patients/patientUI'
import { SettingsBackup } from './SettingsBackup'
import { DentistDirectory, ProcedureDirectory } from './SettingsDirectories'

const tabs = [
  { id: 'clinic', label: 'Dados da clínica e meta' }, { id: 'team', label: 'Equipe de dentistas' },
  { id: 'catalog', label: 'Catálogo de procedimentos' }, { id: 'backup', label: 'Backup e dados locais' },
] as const

function ClinicPanel({ store, admin }: { store: PatientStore; admin: boolean }) {
  const clinic = store.state.clinic
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Dados da clínica e meta</h2><p>Informações exibidas nos documentos e meta usada no Dashboard.</p></div></div>
    <Feedback error={error} success={success} />
    <form key={JSON.stringify(clinic)} onChange={() => { setError(''); setSuccess('') }} onSubmit={(event) => {
      event.preventDefault()
      if (!admin) return
      const data = new FormData(event.currentTarget)
      const result = store.updateClinic({
        name: formText(data, 'name'), cnpj: formText(data, 'cnpj'), address: formText(data, 'address'),
        phone: formText(data, 'phone'), email: formText(data, 'email'), monthlySalesGoal: Number(formText(data, 'goal')),
      })
      setError(result.ok ? '' : result.error)
      setSuccess(result.ok ? 'Dados da clínica atualizados.' : '')
    }}>
      <fieldset disabled={!admin}>
        <div className="form-grid settings-form">
          <Field label="Nome da clínica"><input name="name" defaultValue={clinic.name} required /></Field>
          <Field label="CNPJ"><input name="cnpj" className="numeric" defaultValue={clinic.cnpj} /></Field>
          <Field label="Endereço" wide><input name="address" defaultValue={clinic.address} /></Field>
          <Field label="Telefone"><input name="phone" type="tel" className="numeric" defaultValue={clinic.phone} /></Field>
          <Field label="E-mail"><input name="email" type="email" defaultValue={clinic.email} /></Field>
          <Field label="Meta mensal de vendas (R$)"><input name="goal" className="numeric" type="number" min="0" step="0.01" defaultValue={clinic.monthlySalesGoal} required /></Field>
        </div>
        {admin && <div className="clinical-actions"><button className="button primary" type="submit"><Save size={16} /> Salvar configurações</button></div>}
      </fieldset>
    </form>
  </section>
}

export function SettingsView({ store, today }: { store: PatientStore; today: string }) {
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('clinic')
  const admin = store.state.activeRole === 'admin'
  return <div className="view-stack">
    <div className="view-intro"><div><h1>Configurações</h1><p>Gerencie os dados da clínica, da equipe e do catálogo.</p></div></div>
    <ModuleTabs items={tabs} selected={tab} onSelect={setTab} />
    {!admin && <ReadOnlyNotice>Configurações disponíveis somente para consulta neste perfil.</ReadOnlyNotice>}
    {tab === 'clinic' && <ClinicPanel store={store} admin={admin} />}
    {tab === 'team' && <DentistDirectory store={store} admin={admin} />}
    {tab === 'catalog' && <ProcedureDirectory store={store} admin={admin} />}
    {tab === 'backup' && <SettingsBackup store={store} today={today} admin={admin} />}
  </div>
}
