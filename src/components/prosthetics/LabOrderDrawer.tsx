import type { LabOrderV2 as Order } from '../../types/dentalFoundation'
import { generateId, shiftDay } from '../../utils/dentalEngine'
import { keys } from '../agenda/config'
import { Editor, Links, Options, type View, type ReadField } from '../ui/Operations'
export const stages = {
  enviado: 'Enviado',
  em_prova: 'Em prova',
  ajustes: 'Ajustes',
  recebido: 'Recebido',
  instalado: 'Instalado',
}
export function LabOrderDrawer({ g, row, close }: View & { row: Order | null; close: () => void }) {
  function save(f: ReadField) {
    const patientId = f('patientId'),
      dentistId = f('dentistId'),
      workType = f('workType'),
      labName = f('labName'),
      toothNumbers = f('toothNumbers'),
      sentAt = f('sentAt'),
      expectedReturnDate = f('expectedReturnDate'),
      cost = Number(f('cost')),
      status = keys(stages).find((k) => k === f('status'))
    if (!patientId || !dentistId || !status || !labName || !workType || !toothNumbers)
      return 'Informe paciente, dentista, laboratório, trabalho e dentes.'
    if (expectedReturnDate < sentAt) return 'A previsão de retorno deve ser igual ou posterior ao envio.'
    const order = {
      patientId,
      dentistId,
      workType,
      labName,
      toothNumbers,
      sentAt,
      expectedReturnDate,
      cost,
      status,
      code: row?.code ?? 'LAB-' + generateId('').slice(1, 9).toUpperCase(),
    }
    return row ? g.store.updateLabOrder(row.id, order) : g.store.createLabOrder(order)
  }
  return (
    <Editor
      g={g}
      close={close}
      save={save}
      title={row ? 'Editar pedido · ' + row.code : 'Novo pedido de prótese'}
    >
      <Links g={g} patient={row?.patientId} dentist={row?.dentistId} required />
      <label>
        Laboratório
        <input required name="labName" defaultValue={row?.labName} />
      </label>
      <div className="fields">
        <label>
          Trabalho
          <input required name="workType" defaultValue={row?.workType} />
        </label>
        <label>
          Dentes
          <input required name="toothNumbers" defaultValue={row?.toothNumbers} />
        </label>
      </div>
      <div className="fields">
        <label>
          Envio
          <input required name="sentAt" type="date" defaultValue={row?.sentAt.slice(0, 10) ?? g.today} />
        </label>
        <label>
          Previsão de retorno
          <input
            required
            name="expectedReturnDate"
            type="date"
            defaultValue={row?.expectedReturnDate ?? shiftDay(g.today, 7)}
          />
        </label>
      </div>
      <div className="fields">
        <label>
          Etapa
          <select name="status" defaultValue={row?.status}>
            <Options labels={stages} />
          </select>
        </label>
        {g.admin && (
          <label>
            Custo (R$)
            <input name="cost" type="number" min="0" step="0.01" required defaultValue={row?.cost ?? 0} />
          </label>
        )}
      </div>
    </Editor>
  )
}
