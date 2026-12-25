import { useState } from 'react'
import type {
  DentistV2 as Dentist,
  ProcedureCatalogItemV2 as Procedure,
  ProcedureCategoryV2,
} from '../../types/dentalFoundation'
import { formatBRL as money, timeToMinutes } from '../../utils/dentalEngine'
import { normalize, percent } from '../agenda/config'
import { Actions, Dot, Editor, Grid, New, Options, Tabs, type View, type ReadField } from '../ui/Operations'
import { ClinicBackup } from './ClinicBackup'
const team = 'Corpo clínico',
  catalog = 'Catálogo de procedimentos',
  clinic = 'Clínica & Backup JSON'
export default function SettingsViewV2({ g }: View) {
  const [tab, set] = useState(team)
  if (!g.admin) return null
  return (
    <main className="clinic">
      <Tabs labels={[team, catalog, clinic]} tab={tab} set={set} />
      {tab === team ? <Team g={g} /> : tab === catalog ? <Catalog g={g} /> : <ClinicBackup g={g} />}
    </main>
  )
}
const colors = {
  '#536ea6': 'Azul mineral',
  '#8265a8': 'Violeta',
  '#2e817b': 'Petróleo',
  '#ae704c': 'Cobre',
  '#52525b': 'Grafite',
}
function Status({ active }: { active: boolean }) {
  return <Dot label={active ? 'Ativo' : 'Inativo'} tone={active ? 'bg-emerald-500' : 'bg-zinc-400'} />
}
function Team({ g }: View) {
  const [row, show] = useState<Dentist | null>(),
    rows = g.s.dentists
  function save(f: ReadField) {
    const workStart = f('workStart'),
      workEnd = f('workEnd'),
      commissionPercent = Number(f('commission')),
      slotDurationMinutes = f('slot') === '15' ? 15 : 30
    const name = f('name'),
      cro = f('cro'),
      specialty = f('specialty'),
      chairName = f('chair')
    if (!name || !cro || !specialty || !chairName) return 'Preencha nome, CRO, especialidade e consultório.'
    if (rows.some((d) => d.id !== row?.id && normalize(d.cro) === normalize(cro)))
      return 'CRO já cadastrado. Confira o número e a UF.'
    if (
      workStart < '07:00' ||
      workEnd > '20:00' ||
      timeToMinutes(workEnd) - timeToMinutes(workStart) < slotDurationMinutes
    )
      return 'Use um expediente entre 07:00 e 20:00 com pelo menos um intervalo completo.'
    const entry: Omit<Dentist, 'id'> = {
      name,
      cro,
      specialty,
      chairName,
      workStart,
      workEnd,
      commissionPercent,
      slotDurationMinutes,
      phone: f('phone'),
      email: f('email'),
      color: f('color'),
      active: !!f('active'),
    }
    if (!entry.active && !rows.some((d) => d.active && d.id !== row?.id))
      return 'Mantenha pelo menos um dentista ativo.'
    return row ? g.store.updateDentist(row.id, entry) : g.store.createDentist(entry)
  }
  return (
    <>
      <div className="bar">
        <span className="count mr-auto">{rows.length} dentistas</span>
        <New label="Novo dentista" run={() => show(null)} />
      </div>
      <Grid
        count={rows.length}
        heads={[
          'Nome',
          'CRO',
          'Especialidade',
          'Consultório',
          'Expediente',
          'Intervalo',
          'Comissão',
          'Status',
          'Ações',
        ]}
      >
        {rows.map((d) => (
          <tr key={d.id} className="group">
            <td>
              <span className="bar font-medium">
                <span className="size-1.5 rounded-full" style={{ backgroundColor: d.color }} />
                {d.name}
              </span>
            </td>
            <td className="font-mono">{d.cro}</td>
            <td>{d.specialty}</td>
            <td>{d.chairName}</td>
            <td className="font-mono">
              {d.workStart}–{d.workEnd}
            </td>
            <td className="font-mono">{d.slotDurationMinutes} min</td>
            <td className="font-mono">{percent(d.commissionPercent)}</td>
            <td>
              <Status active={d.active} />
            </td>
            <td>
              <Actions
                edit={() => show(d)}
                remove={() => g.toast.report(g.store.deleteDentist(d.id), 'Dentista excluído.')}
              />
            </td>
          </tr>
        ))}
      </Grid>
      {row !== undefined && (
        <Editor
          g={g}
          title={row ? 'Editar dentista' : 'Novo dentista'}
          save={save}
          close={() => show(undefined)}
        >
          <label>
            Nome
            <input name="name" required defaultValue={row?.name} />
          </label>
          <div className="fields">
            <label>
              CRO
              <input name="cro" required defaultValue={row?.cro} />
            </label>
            <label>
              Especialidade
              <input name="specialty" required defaultValue={row?.specialty} />
            </label>
          </div>
          <div className="fields">
            <label>
              Telefone
              <input type="tel" name="phone" defaultValue={row?.phone} />
            </label>
            <label>
              E-mail
              <input type="email" name="email" defaultValue={row?.email} />
            </label>
          </div>
          <div className="fields">
            <label>
              Consultório / cadeira
              <input name="chair" required defaultValue={row?.chairName} />
            </label>
            <label>
              Cor na agenda
              <select name="color" defaultValue={row?.color}>
                <Options labels={colors} />
              </select>
            </label>
          </div>
          <div className="fields">
            <label>
              Início
              <input required type="time" name="workStart" defaultValue={row?.workStart ?? '08:00'} />
            </label>
            <label>
              Fim
              <input required type="time" name="workEnd" defaultValue={row?.workEnd ?? '18:00'} />
            </label>
          </div>
          <div className="fields">
            <label>
              Intervalo
              <select name="slot" defaultValue={row?.slotDurationMinutes ?? g.s.clinic.defaultSlotMinutes}>
                <option value="15">15 min</option>
                <option value="30">30 min</option>
              </select>
            </label>
            <label>
              Comissão (%)
              <input
                required
                type="number"
                min="0"
                max="100"
                step="0.01"
                name="commission"
                defaultValue={row?.commissionPercent}
              />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" name="active" defaultChecked={row?.active ?? true} />
            Ativo na agenda
          </label>
        </Editor>
      )}
    </>
  )
}
const categories: ProcedureCategoryV2[] = [
  'Prevenção',
  'Dentística',
  'Endodontia',
  'Ortodontia',
  'Implantodontia',
  'Prótese',
  'Cirurgia',
  'Estética',
]
function Catalog({ g }: View) {
  const [row, show] = useState<Procedure | null>(),
    [q, search] = useState(''),
    [cat, set] = useState('')
  const rows = g.s.catalog.filter(
    (c) => (!cat || cat === c.category) && normalize(c.code + ' ' + c.name).includes(normalize(q.trim())),
  )
  function save(f: ReadField) {
    const code = f('code').toUpperCase(),
      name = f('name'),
      category = categories.find((x) => x === f('category'))
    if (!category || !name || !code) return 'Informe código, procedimento e categoria.'
    if (g.s.catalog.some((c) => c.id !== row?.id && c.code.toUpperCase() === code))
      return 'Código em uso. Informe outro código.'
    const entry = {
      code,
      name,
      category,
      defaultPrice: Number(f('price')),
      defaultLabCost: Number(f('cost')),
      defaultDurationMinutes: Number(f('duration')),
      active: !!f('active'),
    }
    return row ? g.store.updateProcedure(row.id, entry) : g.store.createProcedure(entry)
  }
  const options = categories.map((x) => <option key={x}>{x}</option>)
  return (
    <>
      <div className="bar">
        <input
          type="search"
          className="w-64"
          value={q}
          onChange={(e) => search(e.target.value)}
          placeholder="Código ou procedimento"
        />
        <select aria-label="Categoria" value={cat} onChange={(e) => set(e.target.value)}>
          <option value="">Todas as categorias</option>
          {options}
        </select>
        <span className="count mr-auto">{rows.length}</span>
        <New label="Novo procedimento" run={() => show(null)} />
      </div>
      <Grid
        heads={[
          'Código',
          'Procedimento',
          'Categoria',
          'Duração',
          'Preço padrão',
          'Custo lab.',
          'Status',
          'Ações',
        ]}
        count={rows.length}
        reset={() => {
          search('')
          set('')
        }}
      >
        {rows.map((p) => (
          <tr key={p.id} className="group">
            <td className="font-mono">{p.code}</td>
            <td>{p.name}</td>
            <td>{p.category}</td>
            <td className="font-mono">{p.defaultDurationMinutes} min</td>
            <td className="font-mono">{money(p.defaultPrice)}</td>
            <td className="font-mono">{money(p.defaultLabCost)}</td>
            <td>
              <Status active={p.active} />
            </td>
            <td>
              <Actions
                edit={() => show(p)}
                remove={() => g.toast.report(g.store.deleteProcedure(p.id), 'Procedimento excluído.')}
              />
            </td>
          </tr>
        ))}
      </Grid>
      {row !== undefined && (
        <Editor
          g={g}
          title={row ? 'Editar procedimento' : 'Novo procedimento'}
          close={() => show(undefined)}
          save={save}
        >
          <div className="fields">
            <label>
              Código
              <input required name="code" defaultValue={row?.code} />
            </label>
            <label>
              Categoria
              <select name="category" defaultValue={row?.category}>
                {options}
              </select>
            </label>
          </div>
          <label>
            Procedimento
            <input name="name" required defaultValue={row?.name} />
          </label>
          <label>
            Duração (min)
            <input
              required
              type="number"
              name="duration"
              min="15"
              max="240"
              defaultValue={row?.defaultDurationMinutes ?? 30}
            />
          </label>
          <div className="fields">
            <label>
              Preço padrão (R$)
              <input
                required
                name="price"
                type="number"
                min="0"
                step="0.01"
                defaultValue={row?.defaultPrice}
              />
            </label>
            <label>
              Custo lab. (R$)
              <input
                required
                name="cost"
                type="number"
                min="0"
                step="0.01"
                defaultValue={row?.defaultLabCost ?? 0}
              />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" name="active" defaultChecked={row?.active ?? true} />
            Ativo no catálogo
          </label>
        </Editor>
      )}
    </>
  )
}
