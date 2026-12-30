import { useEffect } from 'react'

/** While a provider's payment page is open in our iframe:
 *  - iPhones zoom the whole page into any field under 16px and stay zoomed. The fields belong to
 *    the provider, so we can't enlarge them; maximum-scale stops that jump. iOS still allows
 *    pinch zoom with it. Android would not, and doesn't have the problem, so it is left alone.
 *  - html[data-paying] hides the floating buttons, which would cover the provider's fields. */
export function usePaymentFrame(active: boolean) {
  useEffect(() => {
    if (!active) return
    const root = document.documentElement
    root.dataset.paying = 'true'
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
    const before = meta?.content
    if (ios && meta && before) {
      (document.activeElement as HTMLElement | null)?.blur()
      meta.content = `${before.replace(/,?\s*maximum-scale=[\d.]+/, '')}, maximum-scale=1`
    }
    return () => {
      delete root.dataset.paying
      if (ios && meta && before) meta.content = before
    }
  }, [active])
}
