import { useState } from 'react'
import type { InventoryItem, InventoryMovement } from '../../types/dental'
import { DialogActions, Field, PatientDialog, Report, formText } from '../patients/patientUI'
import type { PatientStore } from '../patients/patientUI'

export const inventoryCategories = [
  'Descartáveis', 'Anestésicos', 'Resinas', 'Endodontia', 'Ortodontia', 'Esterilização',
] as const satisfies readonly InventoryItem['category'][]

export type InventoryModal =
  | { kind: 'item'; item?: InventoryItem }
  | { kind: InventoryMovement['type']; item: InventoryItem }

export function InventoryModals({ modal, store, onClose, onSaved }: {
  modal: InventoryModal; store: PatientStore; onClose: () => void; onSaved: (message: string) => void
}) {
  const [error, setError] = useState('')
  const { item } = modal
  if (modal.kind !== 'item') return <PatientDialog title={modal.kind === 'entrada' ? 'Registrar entrada' : 'Registrar saída'} onClose={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const result = store.addInventoryMovement({
        itemId: modal.item.id, type: modal.kind, quantity: Number(formText(data, 'quantity')), reason: formText(data, 'reason'),
      })
      if (result.ok) onSaved(modal.kind === 'entrada' ? 'Entrada registrada.' : 'Saída registrada.')
      else setError(result.error)
    }}>
      <Report error={error} />
      <p className="movement-context">{modal.item.name} · saldo <span className="numeric">{modal.item.quantity}</span> {modal.item.unit}</p>
      <div className="form-grid">
        <Field label={'Quantidade (' + modal.item.unit + ')'}><input name="quantity" className="numeric" type="number" min="0.001"
          max={modal.kind === 'saida' ? modal.item.quantity : undefined} step="0.001" required /></Field>
        <Field label={store.state.activeRole === 'dentist' ? 'Motivo do uso clínico' : 'Motivo da movimentação'} wide><textarea name="reason" rows={3} required /></Field>
      </div>
      <DialogActions onClose={onClose} label="Registrar movimentação" />
    </form>
  </PatientDialog>

  return <PatientDialog title={item ? 'Editar insumo' : 'Novo insumo'} onClose={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const batch = formText(data, 'batch')
      const expiresAt = formText(data, 'expires')
      const supplier = formText(data, 'supplier')
      const result = store.saveInventoryItem({
        sku: formText(data, 'sku'), name: formText(data, 'name'), unit: formText(data, 'unit'),
        category: formText(data, 'category') as InventoryItem['category'],
        minQuantity: Number(formText(data, 'min')), unitCost: Number(formText(data, 'cost')),
        ...(!item && { quantity: Number(formText(data, 'quantity')) }),
        ...(batch && { batch }), ...(expiresAt && { expiresAt }), ...(supplier && { supplier }),
      }, item?.id)
      if (result.ok) onSaved('Insumo salvo.')
      else setError(result.error)
    }}>
      <Report error={error} />
      <div className="form-grid">
        <Field label="Nome do insumo" wide><input name="name" defaultValue={item?.name} required /></Field>
        <Field label="SKU"><input name="sku" className="numeric" defaultValue={item?.sku} required /></Field>
        <Field label="Categoria"><select name="category" defaultValue={item?.category ?? inventoryCategories[0]}>
          {inventoryCategories.map((category) => <option key={category}>{category}</option>)}</select></Field>
        <Field label="Unidade"><input name="unit" defaultValue={item?.unit} required /></Field>
        <Field label="Estoque mínimo"><input name="min" type="number" min="0" step="0.001" className="numeric" defaultValue={item?.minQuantity ?? 0} required /></Field>
        <Field label="Custo unitário (R$)"><input name="cost" type="number" min="0" step="0.01" className="numeric" defaultValue={item?.unitCost ?? 0} required /></Field>
        {!item && <Field label="Saldo inicial"><input name="quantity" type="number" min="0" step="0.001" className="numeric" defaultValue={0} required /></Field>}
        <Field label="Lote"><input name="batch" className="numeric" defaultValue={item?.batch} /></Field>
        <Field label="Validade"><input name="expires" type="date" className="numeric" defaultValue={item?.expiresAt} /></Field>
        <Field label="Fornecedor" wide><input name="supplier" defaultValue={item?.supplier} /></Field>
      </div>
      <DialogActions onClose={onClose} />
    </form>
  </PatientDialog>
}
