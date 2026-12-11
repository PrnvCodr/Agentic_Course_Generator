import { Search } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useMotionEffects } from '../hooks/useMotionEffects'
import { workspaceLinks } from '../utils/workspaceLinks'
import Dock from './react-bits/Dock/Dock'

const dockColors = {
  '--dock-panel': 'var(--bg-glass)',
  '--dock-panel-edge': 'var(--border-normal)',
  '--dock-panel-highlight': 'transparent',
  '--dock-panel-shadow': 'var(--shadow-md)',
  '--dock-tile': 'var(--bg-surface)',
  '--dock-tile-edge': 'var(--border-subtle)',
  '--dock-tile-highlight': 'transparent',
  '--dock-tile-shadow': 'var(--shadow-sm)',
  '--dock-ink': 'var(--text-primary)',
  '--dock-label': 'var(--bg-card)',
  '--dock-label-ink': 'var(--text-primary)',
  '--dock-dot': 'var(--accent-ink)',
}

export default function WorkspaceDock() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { theme } = useTheme()
  const motion = useMotionEffects()
  const activePath = pathname === '/demo' ? '/' : pathname.startsWith('/course/') ? '/courses' : pathname
  const items = workspaceLinks.map(({ label, to, Icon }) => ({
    icon: <Icon size="1em" aria-hidden="true" />,
    label,
    active: to === activePath,
    current: to === activePath,
    onClick: () => navigate(to),
  }))

  items.push({
    icon: <Search size="1em" aria-hidden="true" />,
    label: 'Quick search',
    onClick: () => window.dispatchEvent(new Event('ttl-search')),
  })

  return <div className="workspace-dock-area">
    <Dock ariaLabel="Learning shortcuts" className="workspace-dock" theme={theme}
      items={items} style={dockColors} accentColor="var(--accent-ink)"
      baseItemSize={44} magnification={motion ? 59 : 44} panelHeight={56}
      gap={7} roundness={0.72} distance={118} bounce={motion} />
  </div>
}
