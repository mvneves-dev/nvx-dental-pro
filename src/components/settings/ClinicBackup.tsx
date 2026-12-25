import { useState, useRef } from 'react'
import type { View } from '../ui/Operations'
export function ClinicBackup({ g }: View) {
  const clinic = g.s.clinic,
    file = useRef<HTMLInputElement>(null)
  const [error, set] = useState(''),
    [issue, report] = useState(''),
    [pending, ask] = useState<{ raw: string; name: string } | 'reset'>()
  function confirm() {
    if (!pending) return
    const result = pending === 'reset' ? g.store.resetToSeed() : g.store.importBackupJson(pending.raw)
    ask(undefined)
    if (!result.ok) {
      report(result.error ?? 'Falha ao carregar os dados.')
      return
    }
    report('')
    g.toast.notify('Dados locais substituídos.')
    g.clear()
    g.navigate('dashboard')
  }
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
      <form
        className="surface editor space-y-3 p-4"
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget),
            f = (k: string) => String(data.get(k) ?? '').trim()
          const name = f('name'),
            cnpj = f('cnpj'),
            croClinic = f('cro'),
            address = f('address'),
            phone = f('phone'),
            email = f('email'),
            defaultSlotMinutes = f('slot') === '15' ? 15 : 30
          if (!name || !croClinic || !address) return set('Informe nome, CRO e endereço da clínica.')
          if (cnpj.replace(/\D/g, '').length !== 14) return set('Informe um CNPJ com 14 dígitos.')
          if (!/^\d{10,11}$/.test(phone.replace(/\D/g, '')))
            return set('Informe o telefone com DDD e 10 ou 11 dígitos.')
          const result = g.store.updateClinicSettings({
            name,
            cnpj,
            croClinic,
            address,
            phone,
            email,
            defaultSlotMinutes,
            recallMonthsDefault: Number(f('months')),
          })
          if (g.toast.report(result, 'Dados da clínica salvos.')) {
            set('')
            g.setDensity(defaultSlotMinutes)
          }
        }}
      >
        <h2 className="font-semibold tracking-tight">Identificação da clínica</h2>
        <label>
          Nome da clínica
          <input required name="name" defaultValue={clinic.name} />
        </label>
        <div className="fields">
          <label>
            CNPJ
            <input required name="cnpj" defaultValue={clinic.cnpj} />
          </label>
          <label>
            CRO da clínica
            <input required name="cro" defaultValue={clinic.croClinic} />
          </label>
        </div>
        <div className="fields">
          <label>
            Telefone
            <input required name="phone" type="tel" defaultValue={clinic.phone} />
          </label>
          <label>
            E-mail
            <input required type="email" name="email" defaultValue={clinic.email} />
          </label>
        </div>
        <label>
          Endereço
          <input required name="address" defaultValue={clinic.address} />
        </label>
        <div className="fields">
          <label>
            Intervalo padrão
            <select name="slot" defaultValue={clinic.defaultSlotMinutes}>
              <option value="15">15 min</option>
              <option value="30">30 min</option>
            </select>
          </label>
          <label>
            Retorno padrão (meses)
            <input required name="months" type="number" min="1" defaultValue={clinic.recallMonthsDefault} />
          </label>
        </div>
        {error && (
          <p role="alert" className="alert critico">
            {error}
          </p>
        )}
        <button className="btn primary">Salvar alterações</button>
      </form>
      <section className="surface space-y-3 p-4">
        <h2 className="font-semibold tracking-tight">Dados locais</h2>
        <p className="text-xs text-zinc-500">
          Os registros ficam neste navegador. O backup contém dados clínicos e financeiros. Guarde o arquivo
          em local seguro.
        </p>
        <div className="bar">
          <button
            className="btn"
            onClick={() => g.toast.report(g.store.exportBackupJson(), 'Backup JSON exportado.')}
          >
            Exportar backup JSON
          </button>
          <button className="btn" onClick={() => file.current?.click()}>
            Importar backup JSON
          </button>
          <input
            hidden
            ref={file}
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const selected = e.target.files?.[0]
              e.target.value = ''
              if (!selected) return
              report('')
              ask(undefined)
              try {
                const raw = await selected.text(),
                  result = g.store.validateBackup(raw)
                if (result.ok) ask({ raw, name: selected.name })
                else report(result.error ?? 'Backup inválido.')
              } catch {
                report('Não foi possível ler o arquivo. Selecione outro JSON.')
              }
            }}
          />
        </div>
        <div className="border-t pt-3">
          <button
            className="btn"
            onClick={() => {
              report('')
              ask('reset')
            }}
          >
            Restaurar dados de demonstração
          </button>
        </div>
        {pending && (
          <div className="space-y-2 rounded-md border bg-zinc-50 p-3 text-xs">
            <p>
              Substituir todos os dados deste navegador{' '}
              {pending === 'reset' ? 'pela demonstração' : 'pelo arquivo ' + pending.name}?
            </p>
            <div className="bar">
              <button className="btn" onClick={() => ask(undefined)}>
                Cancelar
              </button>
              <button className="btn primary" onClick={confirm}>
                Confirmar substituição
              </button>
            </div>
          </div>
        )}
        {issue && (
          <p className="alert critico" role="alert">
            {issue}
          </p>
        )}
      </section>
    </div>
  )
}
