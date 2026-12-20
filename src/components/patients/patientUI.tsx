import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import type { useDentalStore } from '../../hooks/useDentalStore'
import type { Dentist, Patient } from '../../types/dental'

export type PatientStore = ReturnType<typeof useDentalStore>
export type ClinicalTabProps = { patient: Patient; store: PatientStore; readOnly: boolean }

export const patientStatuses: Record<Patient['status'], string> = {
  ativo: 'Ativo', em_tratamento: 'Em tratamento', inativo: 'Inativo',
}

export function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={'form-field' + (wide ? ' wide' : '')}><span>{label}</span>{children}</label>
}

export function Report({ error }: { error: string }) {
  return error ? <p className="form-error" role="alert">{error}</p> : null
}

export function DentistOptions({ dentists }: { dentists: Dentist[] }) {
  return <><option value="" disabled>Selecione um dentista</option>{dentists.map((dentist) =>
    <option key={dentist.id} value={dentist.id}>{dentist.name}</option>,
  )}</>
}

export function PatientDialog({ title, wide = false, onClose, children }: {
  title: string; wide?: boolean; onClose: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog className={'modal patient-dialog' + (wide ? ' patient-dialog-wide' : '')} ref={ref} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="modal-body">
      <div className="modal-heading"><h2 id={titleId}>{title}</h2>
        <button className="icon-button" type="button" onClick={onClose} aria-label="Fechar"><X size={19} /></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function DialogActions({ onClose, label = 'Salvar' }: { onClose: () => void; label?: string }) {
  return <div className="modal-actions"><div>
    <button type="button" className="button secondary" onClick={onClose}>Cancelar</button>
    <button type="submit" className="button primary">{label}</button>
  </div></div>
}

export function formText(data: FormData, name: string) {
  return String(data.get(name) ?? '').trim()
}
