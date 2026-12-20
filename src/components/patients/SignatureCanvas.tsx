import { Eraser } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { PointerEvent } from 'react'

type Point = { x: number; y: number }
const width = 600
const height = 160

export function SignatureCanvas({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Point[][]>([])
  const activePointer = useRef<number | null>(null)

  function redraw() {
    const surface = canvas.current
    const context = surface?.getContext('2d')
    if (!surface || !context) return
    context.setTransform(surface.width / width, 0, 0, surface.height / height, 0, 0)
    context.clearRect(0, 0, width, height)
    context.strokeStyle = '#243757'
    context.fillStyle = '#243757'
    context.lineWidth = 2.6
    context.lineCap = 'round'
    context.lineJoin = 'round'
    for (const stroke of strokes.current) {
      const first = stroke[0]
      if (!first) continue
      context.beginPath()
      if (stroke.length === 1) {
        context.arc(first.x, first.y, 1.3, 0, 2 * Math.PI)
        context.fill()
      } else {
        context.moveTo(first.x, first.y)
        for (const point of stroke.slice(1)) context.lineTo(point.x, point.y)
        context.stroke()
      }
    }
  }

  useEffect(() => {
    const surface = canvas.current
    if (!surface) return
    function resize() {
      if (!surface) return
      const { width: cssWidth, height: cssHeight } = surface.getBoundingClientRect()
      if (!cssWidth || !cssHeight) return
      const ratio = window.devicePixelRatio || 1
      surface.width = Math.ceil(cssWidth * ratio)
      surface.height = Math.ceil(cssHeight * ratio)
      redraw()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(surface)
    window.addEventListener('resize', resize)
    return () => { observer.disconnect(); window.removeEventListener('resize', resize) }
  }, [])

  function point(event: PointerEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - rect.left) * width / rect.width, y: (event.clientY - rect.top) * height / rect.height }
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (activePointer.current !== event.pointerId) return
    activePointer.current = null
    onChange(event.currentTarget.toDataURL('image/png'))
  }

  return <div className="signature-pad">
    <div className="section-head"><strong>Assinatura manuscrita</strong>
      <button type="button" className="text-button" onClick={() => {
        strokes.current = []
        activePointer.current = null
        redraw()
        onChange(null)
      }}><Eraser size={15} /> Limpar assinatura</button></div>
    <canvas ref={canvas} aria-label="Área de assinatura com mouse, caneta ou toque"
      onPointerDown={(event) => {
        if (event.button !== 0 || activePointer.current !== null) return
        event.currentTarget.setPointerCapture(event.pointerId)
        activePointer.current = event.pointerId
        strokes.current.push([point(event)])
        redraw()
      }}
      onPointerMove={(event) => {
        if (activePointer.current !== event.pointerId) return
        strokes.current.at(-1)?.push(point(event))
        redraw()
      }}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
  </div>
}
