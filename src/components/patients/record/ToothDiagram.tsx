import type { ToothRecordV2, ToothFaceV2, ToothConditionV2 } from '../../../types/dentalFoundation'
export const conditions: Record<ToothConditionV2, [string, string]> = {
  saudavel: ['Saudável', '#ffffff'],
  carie: ['Cárie', '#ef4444'],
  restauracao: ['Restauração', '#3b82f6'],
  canal: ['Canal', '#8b5cf6'],
  coroa: ['Coroa', '#f59e0b'],
  implante: ['Implante', '#0d9488'],
  extracao_indicada: ['Extração indicada', '#dc2626'],
  ausente: ['Ausente', '#f4f4f5'],
}
export const faces = { O: 'Oclusal', V: 'Vestibular', L: 'Lingual', M: 'Mesial', D: 'Distal' }
export function ToothDiagram({
  n,
  r,
  selected,
  choose,
}: {
  n: number
  r: ToothRecordV2 | undefined
  selected: boolean
  choose: (f?: ToothFaceV2) => void
}) {
  const upper = n < 30,
    right = n < 20 || n >= 40,
    c = r?.wholeTooth ?? 'saudavel'
  const shapes: [ToothFaceV2, string][] = [
    [upper ? 'V' : 'L', '1,1 41,1 29,13 13,13'],
    [upper ? 'L' : 'V', '1,41 41,41 29,29 13,29'],
    [right ? 'D' : 'M', '1,1 13,13 13,29 1,41'],
    [right ? 'M' : 'D', '41,1 29,13 29,29 41,41'],
    ['O', '13,13 29,13 29,29 13,29'],
  ]
  return (
    <div
      className={
        'flex items-center gap-1 rounded ' +
        (upper ? 'flex-col ' : 'flex-col-reverse ') +
        (selected ? 'ring-2 ring-zinc-900 ring-offset-1' : '')
      }
    >
      <button className="w-full font-mono text-[11px] hover:bg-zinc-100" onClick={() => choose()}>
        {n}
      </button>
      <svg width="42" height="42" viewBox="0 0 42 42">
        {shapes.map(([f, points]) => {
          const condition = r?.faces[f] ?? c,
            title =
              'Dente ' +
              n +
              ' — Face ' +
              (f === 'O' && n % 10 <= 3 ? 'Incisal' : faces[f]) +
              ' (' +
              f +
              '): ' +
              conditions[condition][0]
          return (
            <polygon
              key={f}
              role="button"
              tabIndex={0}
              aria-label={title}
              points={points}
              fill={conditions[condition][1]}
              stroke={condition === 'saudavel' || condition === 'ausente' ? '#d4d4d8' : '#ffffff'}
              strokeDasharray={condition === 'ausente' ? '3 2' : undefined}
              className="cursor-pointer hover:brightness-90 focus:brightness-90"
              onClick={() => choose(f)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  choose(f)
                }
              }}
            >
              <title>{title}</title>
            </polygon>
          )
        })}
        <g pointerEvents="none" stroke="white" strokeWidth="2" fill="none">
          {c === 'extracao_indicada' && <path d="M6 6L36 36M6 36L36 6" strokeWidth="4" />}
          {c === 'canal' && <path d="M21 5V37" />}
          {c === 'implante' && <path d="M10 14H32M12 20H30M15 26H27M21 14V34" />}
          {c === 'coroa' && <rect x="2" y="2" width="38" height="38" rx="4" stroke="#b45309" />}
        </g>
      </svg>
    </div>
  )
}
