import { useEffect, useState } from 'react'
import { CircleCheck, TriangleAlert, X } from 'lucide-react'
import type { Result } from '../../hooks/useDentalStoreV2'
import { generateId } from '../../utils/dentalEngine'
type Toast = { id: string; message: string; tone: 'success' | 'error' | 'warning' }
export function useNotices() {
  const [notices, set] = useState<Toast[]>([])
  function notify(message: string, tone: Toast['tone'] = 'success') {
    set((prev) => [...prev, { message, tone, id: generateId() }])
  }
  function report(result: Result, message: string) {
    notify(result.ok ? message : (result.error ?? 'Falha ao salvar.'), result.ok ? 'success' : 'error')
    return result.ok
  }
  return { notices, notify, report, dismiss: (id: string) => set((prev) => prev.filter((t) => t.id !== id)) }
}
function Notice({ item, dismiss }: { item: Toast; dismiss: (id: string) => void }) {
  useEffect(() => {
    const t = setTimeout(() => dismiss(item.id), 4000)
    return () => clearTimeout(t)
  }, [item])
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-white p-3 shadow-lg">
      {item.tone === 'success' ? (
        <CircleCheck strokeWidth={1.75} className="text-emerald-600" />
      ) : (
        <TriangleAlert
          strokeWidth={1.75}
          className={item.tone === 'error' ? 'text-red-600' : 'text-amber-600'}
        />
      )}
      {item.message}
      <button aria-label="Fechar aviso" onClick={() => dismiss(item.id)}>
        <X strokeWidth={1.75} />
      </button>
    </div>
  )
}
export function InlineToast({ notices, dismiss }: ReturnType<typeof useNotices>) {
  return (
    <div role="status" className="fixed right-4 bottom-4 z-50 max-w-xs space-y-2">
      {notices.map((item) => (
        <Notice key={item.id} item={item} dismiss={dismiss} />
      ))}
    </div>
  )
}
