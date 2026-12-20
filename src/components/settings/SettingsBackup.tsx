import { Download, RotateCcw, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { downloadFile } from '../../utils/exportCsv'
import { Feedback } from '../operationsUI'
import type { PatientStore } from '../patients/patientUI'

export function SettingsBackup({ store, today, admin }: { store: PatientStore; today: string; admin: boolean }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  async function importFile(file: File) {
    if (!window.confirm('Substituir os dados locais pelo conteúdo deste backup?')) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const result = store.importBackup(await file.text())
      setError(result.ok ? '' : result.error)
      setSuccess(result.ok ? 'Backup importado. Os dados locais foram atualizados.' : '')
    } catch {
      setError('Não foi possível ler o arquivo selecionado.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="panel clinical-panel">
    <div className="section-head"><div><h2>Backup e dados locais</h2><p>Os registros são salvos no navegador em uso.</p></div></div>
    <Feedback error={error} success={success} />
    <div className="settings-backup-list">
      <div><span className="metric-icon tone-teal"><Download size={18} /></span><div><h3>Exportar backup JSON</h3>
        <p>Salva uma cópia dos dados clínicos, agenda, financeiro, estoque e configurações.</p></div>
        {admin && <button type="button" className="button secondary" disabled={busy} onClick={() => {
          const result = store.exportBackup()
          if (result.ok) downloadFile('nvx-dental-pro-backup-' + today + '.json', result.data, 'application/json;charset=utf-8')
          setError(result.ok ? '' : result.error)
          setSuccess(result.ok ? 'Download do backup solicitado.' : '')
        }}><Download size={16} /> Exportar backup JSON</button>}</div>
      <div><span className="metric-icon tone-blue"><Upload size={18} /></span><div><h3>Importar backup JSON</h3>
        <p>Valida o arquivo e substitui os dados locais pela cópia selecionada.</p></div>
        {admin && <><input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void importFile(file)
        }} /><button type="button" className="button secondary" disabled={busy} onClick={() => fileInput.current?.click()}>
          <Upload size={16} /> {busy ? 'Importando…' : 'Importar backup JSON'}</button></>}</div>
      <div><span className="metric-icon tone-amber"><RotateCcw size={18} /></span><div><h3>Restaurar dados de demonstração</h3>
        <p>Substitui as alterações deste navegador pelos registros fictícios iniciais.</p></div>
        {admin && <button type="button" className="button danger" disabled={busy} onClick={() => {
          if (!window.confirm('Restaurar os dados de demonstração? Os registros locais atuais serão substituídos.')) return
          const result = store.resetToSeed()
          setError(result.ok ? '' : result.error)
          setSuccess(result.ok ? 'Dados de demonstração restaurados.' : '')
        }}><RotateCcw size={16} /> Restaurar dados de demonstração</button>}</div>
    </div>
  </section>
}
