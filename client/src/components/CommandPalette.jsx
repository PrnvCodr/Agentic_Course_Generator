import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { listCourses } from '../utils/library'

// Global command palette — open with Cmd/Ctrl+K.
export default function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [courses, setCourses] = useState([])
  const [active, setActive] = useState(0)
  const navigate = useNavigate()
  const { theme, toggle } = useTheme()
  const inputRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); setOpen((o) => !o)
      } else if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    const show = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('ttl-search', show)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('ttl-search', show)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    listCourses().then(setCourses).catch(() => {})
    const t = setTimeout(() => inputRef.current?.focus(), 40)
    return () => clearTimeout(t)
  }, [open])

  const commands = useMemo(() => {
    const base = [
      { id: 'nav-home', label: 'Go to Home', hint: 'Generate', action: () => navigate('/') },
      { id: 'nav-courses', label: 'My Courses', hint: 'Library', action: () => navigate('/courses') },
      { id: 'nav-dashboard', label: 'Dashboard', hint: 'Your stats', action: () => navigate('/dashboard') },
      { id: 'act-theme', label: `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`, hint: 'Appearance', action: toggle },
    ]
    const courseCmds = courses.map((c) => ({
      id: c._id, label: c.title, hint: 'Open course', action: () => navigate(`/course/${c._id}`),
    }))
    const all = [...base, ...courseCmds]
    const q = query.trim().toLowerCase()
    if (!q) return all
    return all.filter((c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q))
  }, [courses, query, theme, toggle, navigate])

  const close = () => { setOpen(false); setQuery(''); setActive(0) }
  const run = (cmd) => { close(); cmd.action() }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, commands.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && commands[active]) { e.preventDefault(); run(commands[active]) }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="cmdk-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div
            className="cmdk-panel" role="dialog" aria-modal="true" aria-label="Quick search"
            initial={{ opacity: 0, y: -18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
          >
            <input
              ref={inputRef}
              className="cmdk-input" aria-label="Search courses and actions"
              placeholder="Search courses and actions..."
              value={query}
              onChange={(e) => { setQuery(e.target.value); setActive(0) }}
              onKeyDown={onKeyDown}
            />
            <div className="cmdk-list">
              {commands.length === 0 && <div className="cmdk-empty">No results</div>}
              {commands.map((c, i) => (
                <button
                  key={c.id}
                  className={`cmdk-item ${i === active ? 'active' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => run(c)}
                >
                  <span className="cmdk-label truncate">{c.label}</span>
                  <span className="cmdk-hint">{c.hint}</span>
                </button>
              ))}
            </div>
            <div className="cmdk-footer">
              <span><kbd className="kbd">↑↓</kbd> navigate</span>
              <span><kbd className="kbd">↵</kbd> select</span>
              <span><kbd className="kbd">esc</kbd> close</span>
            </div>
          </motion.div>

          <style>{`
            .cmdk-overlay { position: fixed; inset: 0; z-index: 9998; background: rgba(0,0,0,0.5); backdrop-filter: blur(4px); display: flex; align-items: flex-start; justify-content: center; padding-top: 12vh; }
            .cmdk-panel { width: min(560px, 92vw); background: var(--bg-surface); border: 1px solid var(--border-bright); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); overflow: hidden; }
            .cmdk-input { width: 100%; padding: 18px 20px; background: transparent; border: none; border-bottom: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 1rem; outline: none; font-family: 'Inter', sans-serif; }
            .cmdk-list { max-height: 340px; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 2px; }
            .cmdk-empty { padding: 24px; text-align: center; color: var(--text-muted); font-size: 0.9rem; }
            .cmdk-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 11px 14px; border: none; background: transparent; border-radius: var(--radius-md); cursor: pointer; text-align: left; color: var(--text-secondary); transition: background var(--transition-fast); }
            .cmdk-item.active { background: var(--bg-elevated); color: var(--text-primary); }
            .cmdk-label { font-size: 0.9rem; font-weight: 500; }
            .cmdk-hint { font-size: 0.72rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; flex-shrink: 0; }
            .cmdk-footer { display: flex; gap: 16px; padding: 10px 16px; border-top: 1px solid var(--border-subtle); font-size: 0.72rem; color: var(--text-muted); }
            .kbd { display: inline-block; padding: 1px 6px; border: 1px solid var(--border-normal); border-radius: 5px; font-size: 0.7rem; background: var(--bg-elevated); }
          `}</style>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
