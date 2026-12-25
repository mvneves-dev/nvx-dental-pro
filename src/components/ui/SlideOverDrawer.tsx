import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
type ModalProps = { title: string; onClose: () => void; children: ReactNode; className: string }
export function Modal({ title, onClose, className, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    el.querySelector<HTMLElement>('input:not(:disabled),select:not(:disabled),textarea')?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={className}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
export function SlideOverDrawer({
  title,
  onClose,
  children,
  footer,
  size = 'md',
}: Omit<ModalProps, 'className'> & { footer: ReactNode; size?: 'md' | 'lg' }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      className={'sheet w-full ' + (size === 'md' ? 'max-w-lg' : 'max-w-2xl')}
    >
      <section className="flex h-full flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b px-5">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          <button className="icon" aria-label="Fechar" onClick={onClose}>
            <X strokeWidth={1.75} />
          </button>
        </header>
        <div className="editor flex-1 space-y-4 overflow-auto px-5 py-4">{children}</div>
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-zinc-50/70 px-5 py-3">
          {footer}
        </footer>
      </section>
    </Modal>
  )
}
export function DeleteButton({
  onDelete,
  onAsk,
  confirming,
}: {
  onDelete: () => void
  onAsk: (value: boolean) => void
  confirming: boolean
}) {
  return (
    <div className="mr-auto flex items-center gap-1 text-red-700">
      <button className="btn" onClick={() => (confirming ? onDelete() : onAsk(true))}>
        {confirming ? 'Confirmar exclusão' : 'Excluir'}
      </button>
      {confirming && (
        <button className="btn" onClick={() => onAsk(false)}>
          Manter
        </button>
      )}
    </div>
  )
}
