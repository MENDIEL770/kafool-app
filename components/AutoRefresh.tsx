'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Coming back to the app after a minute or more reloads the figures on the screen. */
export default function AutoRefresh() {
  const router = useRouter()
  useEffect(() => {
    let left = Date.now()
    const onChange = () => {
      if (document.hidden) left = Date.now()
      else if (Date.now() - left > 60_000) router.refresh()
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [router])
  return null
}
