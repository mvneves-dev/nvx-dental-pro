import { useState } from 'react'
import type { Agenda } from '../agenda/useAgenda'
import type { PatientV2 } from '../../types/dentalFoundation'
import { SlideOverDrawer } from '../ui/SlideOverDrawer'
import { generateId } from '../../utils/dentalEngine'
export type Context = { g: Agenda; p: PatientV2 }
const labels = {
  name: 'Nome completo',
  cpf: 'CPF',
  birthDate: 'Nascimento',
  phone: 'Telefone',
  email: 'E-mail',
  insuranceName: 'Convênio',
  nextRecallDate: 'Próximo recall',
}
import { keys } from '../agenda/config'
export function PatientFormDrawer({
  g,
  p,
  close,
}: {
  g: Agenda
  p: PatientV2 | undefined
  close: () => void
}) {
  const [error, set] = useState(''),
    [ask, confirm] = useState(false)
  return (
    <SlideOverDrawer
      title={p ? 'Editar cadastro' : 'Novo paciente'}
      onClose={close}
      footer={
        <>
          {error && <p className="alert critico w-full">{error}</p>}
          {p && (
            <button
              className="btn mr-auto"
              onClick={() => {
                if (!ask) return confirm(true)
                if (g.toast.report(g.store.togglePatientActive(p.id), 'Status atualizado.')) close()
              }}
            >
              {ask ? 'Confirmar ' : ''}
              {p.active ? 'Inativar' : 'Reativar'}
            </button>
          )}
          <button className="btn" onClick={close}>
            Cancelar
          </button>
          <button className="btn primary" form="patient">
            Salvar cadastro
          </button>
        </>
      }
    >
      <form
        id="patient"
        className="grid grid-cols-2 gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget),
            read = (k: string) => String(data.get(k) ?? '').trim()
          const fields = {
            name: read('name'),
            cpf: read('cpf'),
            birthDate: read('birthDate'),
            phone: read('phone'),
            email: read('email'),
            insuranceName: read('insuranceName') || 'Particular',
            preferredDentistId: read('preferredDentistId'),
          }
          const cpf = fields.cpf.replace(/\D/g, '')
          if (
            fields.name.length < 3 ||
            cpf.length !== 11 ||
            !/^\d{10,11}$/.test(fields.phone.replace(/\D/g, ''))
          )
            return set('Informe nome, CPF de 11 dígitos e telefone com DDD.')
          if (g.s.patients.some((x) => x.id !== p?.id && x.cpf.replace(/\D/g, '') === cpf))
            return set('CPF já cadastrado.')
          const nextRecallDate = read('nextRecallDate')
          const r = p
            ? g.store.updatePatient(p.id, { ...fields, nextRecallDate })
            : g.store.createPatient({
                ...fields,
                ...(nextRecallDate ? { nextRecallDate } : {}),
                active: data.has('active'),
                createdAt: new Date().toISOString(),
                code: generateId('PAC').slice(0, 12).toUpperCase(),
                anamnesisAlerts: [],
                anamnesisNotes: '',
              })
          if (r.ok) {
            g.toast.notify('Cadastro salvo.')
            close()
          } else set(r.error ?? 'Revise os campos.')
        }}
      >
        {keys(labels).map((k) => (
          <label key={k} className={k === 'name' ? 'col-span-2' : ''}>
            {labels[k]}
            <input
              required={['name', 'cpf', 'birthDate', 'phone'].includes(k)}
              name={k}
              type={k.endsWith('Date') ? 'date' : k === 'email' ? 'email' : 'text'}
              max={k === 'birthDate' ? g.today : undefined}
              defaultValue={p?.[k]}
            />
          </label>
        ))}
        <label className="col-span-2">
          Dentista preferencial
          <select name="preferredDentistId" defaultValue={p?.preferredDentistId}>
            <option value="">Sem preferência</option>
            {g.dentists.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        {!p && (
          <label className="check">
            <input name="active" defaultChecked type="checkbox" />
            Ativo
          </label>
        )}
      </form>
    </SlideOverDrawer>
  )
}
