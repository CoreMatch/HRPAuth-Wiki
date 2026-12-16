import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import './web.css'
import './custom.css'

// HA web family scope (WEB-FAMILY-SPEC-20261216): the vendored @ha/ui
// web.css tokens apply under [data-ha-web]; this site is the Armorial
// product surface, and light/dark follows VitePress's `.dark` class.
function syncHaAttrs() {
  const root = document.documentElement
  root.setAttribute('data-ha-web', '')
  root.setAttribute('data-ha-product', 'armorial')
  root.setAttribute(
    'data-ha-theme',
    root.classList.contains('dark') ? 'dark' : 'light'
  )
}

export default {
  extends: DefaultTheme,
  enhanceApp() {
    if (typeof document === 'undefined') return
    syncHaAttrs()
    new MutationObserver(syncHaAttrs).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
  },
} satisfies Theme