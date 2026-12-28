'use client'

import { useEffect, useRef } from 'react'

/** Bottom sheet for phones. A native modal <dialog>, so focus stays inside, Esc and
    the Android back gesture close it, and it sits above everything. Drag the handle
    down, or tap outside, to close. */
export default function Sheet({ open, onClose, title, children }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const drag = useRef<{ y: number; t: number } | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    else if (!open && el.open) el.close()
  }, [open])

  function move(e: React.PointerEvent) {
    if (!drag.current || !ref.current) return
    ref.current.style.transition = 'none'
    ref.current.style.translate = `0 ${Math.max(0, e.clientY - drag.current.y)}px`
  }
  function end(e: React.PointerEvent) {
    const el = ref.current, d = drag.current
    if (!d || !el) return
    drag.current = null
    const dy = e.clientY - d.y
    el.style.transition = ''
    el.style.translate = ''
    // far enough, or a quick flick
    if (e.type === 'pointerup' && (dy > 110 || (dy > 24 && dy / (e.timeStamp - d.t) > 0.5))) onClose()
  }

  return (
    <dialog ref={ref} className="kf-sheet" aria-label={title} dir="rtl" onClose={onClose}
      onClick={e => { if (e.target === ref.current) onClose() }}>
      <div className="flex max-h-[88dvh] flex-col">
        <div className="shrink-0 cursor-grab touch-none select-none px-5 pt-2.5 pb-3"
          onPointerDown={e => { drag.current = { y: e.clientY, t: e.timeStamp }; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#C3C8D8]" />
          <h2 className="text-lg font-extrabold">{title}</h2>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">{children}</div>
      </div>
    </dialog>
  )
}
