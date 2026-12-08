import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { BookOpen, Command, CreditCard, LayoutDashboard, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Plus, Sun } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../context/ThemeContext'
import { leaveDemo } from '../utils/demo'
import logo from '../assets/logo.png'

const links = [
  { label: 'Create course', to: '/', Icon: Plus },
  { label: 'My courses', to: '/courses', Icon: BookOpen },
  { label: 'Dashboard', to: '/dashboard', Icon: LayoutDashboard },
  { label: 'Pricing', to: '/pricing', Icon: CreditCard },
]

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const [open, setOpen] = useState(false)
  const { user, isConfigured, isDemo, canSignIn, safeLogout } = useAuth()
  const { theme, toggle } = useTheme()
  const email = user?.email?.trim()
  const profileName = isDemo ? 'Demo mode' : user?.name?.trim() || email || 'Learner'
  const profileDetail = isDemo ? 'Sample workspace' : email || 'Personal workspace'
  const showProfileDetail = profileDetail.toLowerCase() !== profileName.toLowerCase()
  const close = () => setOpen(false)
  const search = () => { close(); window.dispatchEvent(new Event('ttl-search')) }

  return <div className={`workspace-nav ${collapsed ? 'is-compact' : ''}`}>
    <header className="workspace-topbar">
      <Link to="/" className="wordmark"><img src={logo} alt="" width="31" height="31" />Text-to-Learn</Link>
      <button type="button" className="icon-button" aria-expanded={open} aria-controls="workspace-rail" aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(!open)}><Menu size={21} aria-hidden="true" /></button>
    </header>
    {open && <button className="rail-backdrop" aria-label="Close navigation" onClick={close} />}
    <aside id="workspace-rail" className={`workspace-rail ${open ? 'is-open' : ''}`} onKeyDown={(event) => { if (event.key === 'Escape') close() }}>
      <Link className="wordmark rail-brand" to="/" onClick={close} aria-label="Text-to-Learn home"><img src={logo} alt="" width="39" height="39" /><span>Text-to-Learn</span></Link>
      <nav className="rail-links" aria-label="Workspace">
        {links.map(({ label, to, Icon }) => <NavLink key={to} to={to} end className="rail-link" onClick={close} title={collapsed ? label : undefined} aria-label={label}><Icon size={19} aria-hidden="true" /><span>{label}</span></NavLink>)}
      </nav>
      <button type="button" className="rail-link" aria-label="Quick search" onClick={search}><Command size={19} aria-hidden="true" /><span>Quick search</span></button>
      <div className="rail-bottom">
        <button type="button" className="rail-link" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}<span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span></button>
        <button type="button" className="rail-link rail-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>{collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}<span>Collapse sidebar</span></button>
        <div className="rail-profile">
          <span className="profile-initial" aria-hidden="true">{profileName.slice(0, 1).toUpperCase()}</span>
          <div>
            <strong title={profileName}>{profileName}</strong>
            {showProfileDetail && <small title={profileDetail}>{profileDetail}</small>}
          </div>
          {(isConfigured || canSignIn) && <button className="icon-button" type="button" onClick={isDemo ? leaveDemo : safeLogout} aria-label={isDemo ? 'Leave demo' : 'Sign out'}><LogOut size={17} aria-hidden="true" /></button>}
        </div>
      </div>
    </aside>
  </div>
}
