/* eslint-disable react-refresh/only-export-components */
import { flushSync } from 'react-dom'
import { createContext, useContext, useLayoutEffect, useState } from 'react'

const ThemeContext = createContext(null)
const THEME_PAUSE_MS = 350

export const useTheme = () => useContext(ThemeContext) || { theme: 'light', toggle: () => {} }

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('ttl_theme') === 'dark' ? 'dark' : 'light' } catch { return 'light' }
  })

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('ttl_theme', theme) } catch { /* ignore */ }
  }, [theme])

  const toggle = () => {
    const root = document.documentElement
    if (root.dataset.themeTransition) return

    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTheme(nextTheme)
      return
    }

    root.dataset.themeTransition = nextTheme
    const finish = () => { delete root.dataset.themeTransition }
    if (!document.startViewTransition) {
      window.setTimeout(() => { setTheme(nextTheme); finish() }, THEME_PAUSE_MS)
      return
    }

    const transition = document.startViewTransition(() => flushSync(() => setTheme(nextTheme)))
    transition.finished.then(finish, finish)
  }

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>
}
