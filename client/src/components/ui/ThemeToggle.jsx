import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'

export default function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme'
  const Icon = dark ? Sun : Moon

  return <button className="icon-button theme-toggle" type="button" aria-label={label} title={label} onClick={toggle}>
    <Icon size={18} aria-hidden="true" />
  </button>
}
