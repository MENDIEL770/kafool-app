'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { RotateCw } from 'lucide-react'

const NEEDED = 90   // how far the finger travels, in px, before letting go refreshes

/** Pull down from the top to refresh. Browsers and Android already do this themselves;
 *  an app installed on an iPhone's home screen doesn't, so it is only switched on there. */
export default function PullToRefresh() {
  const el = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const edited = useRef(false)
  useEffect(() => { edited.current = false }, [pathname])

  useEffect(() => {
    if ((navigator as Navigator & { standalone?: boolean }).standalone !== true) return
    let x = 0, y = 0, pulled = 0, active = false, busy = false

    const show = (d: number) => {
      const s = el.current
      if (!s) return
      const p = Math.min(1, d / NEEDED)
      s.style.transition = d ? 'none' : ''
      s.style.opacity = String(p)
      s.style.transform = `translate(-50%, ${p * 28}px) rotate(${p * 270}deg)`
      s.dataset.ready = String(p === 1)
    }
    const stop = () => { active = false; pulled = 0; if (!busy) show(0) }

    const start = (e: TouchEvent) => {
      const t = e.target as Element
      if (busy || e.touches.length > 1) return stop()
      if (window.scrollY > 0 || t.closest('dialog, [role="dialog"], .fixed, input[type="range"], canvas, [draggable="true"]')) return
      // A list that scrolls by itself keeps its own gesture.
      for (let n: Element | null = t; n && n !== document.body; n = n.parentElement) if (n.scrollTop > 0) return
      active = true; pulled = 0
      x = e.touches[0].clientX; y = e.touches[0].clientY
    }
    const move = (e: TouchEvent) => {
      if (!active) return
      const dx = Math.abs(e.touches[0].clientX - x), dy = e.touches[0].clientY - y
      if (e.touches.length > 1 || window.scrollY > 0 || (pulled === 0 && dx > 10 && dx > dy)) return stop()
      pulled = Math.max(0, dy)
      show(pulled > 12 ? pulled : 0)
    }
    const end = () => {
      if (!active) return
      const go = pulled >= NEEDED
      if (!go || (edited.current && !window.confirm('יש שינויים שאולי לא נשמרו. לרענן בכל זאת?'))) return stop()
      active = false; busy = true
      el.current?.setAttribute('data-busy', 'true')
      window.location.reload()
    }
    const onInput = (e: Event) => {
      const t = e.target as HTMLInputElement
      if (t.closest?.('main') && t.type !== 'search' && !/חיפוש/.test(t.placeholder || '')) edited.current = true
    }

    const o = { passive: true } as const
    document.addEventListener('touchstart', start, o)
    document.addEventListener('touchmove', move, o)
    document.addEventListener('touchend', end, o)
    document.addEventListener('touchcancel', stop, o)
    document.addEventListener('input', onInput)
    return () => {
      document.removeEventListener('touchstart', start)
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend', end)
      document.removeEventListener('touchcancel', stop)
      document.removeEventListener('input', onInput)
    }
  }, [])

  return <div ref={el} className="kf-pull lg:hidden" aria-hidden><RotateCw /></div>
}
