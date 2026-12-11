import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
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
  const returnFocus = useRef(null)

  function close() {
    setOpen(false)
    setQuery('')
    setActive(0)
  }

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (open) close()
        else show()
      }
    }
    const show = () => {
      if (!open) returnFocus.current = document.activeElement
      setOpen(true)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('ttl-search', show)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('ttl-search', show)
    }
  }, [open])

  useEffect(() => {
    if (open) listCourses().then(setCourses).catch(() => {})
  }, [open])

  const commands = useMemo(() => {
    const actions = [
      { id: 'nav-home', label: 'Go to Home', hint: 'Generate', action: () => navigate('/') },
      { id: 'nav-courses', label: 'My Courses', hint: 'Library', action: () => navigate('/courses') },
      { id: 'nav-dashboard', label: 'Dashboard', hint: 'Your stats', action: () => navigate('/dashboard') },
      { id: 'act-theme', label: `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`, hint: 'Appearance', action: toggle },
    ]
    const all = [...actions, ...courses.map((course) => ({
      id: course._id, label: course.title, hint: 'Open course', action: () => navigate(`/course/${course._id}`),
    }))]
    const search = query.trim().toLowerCase()
    return all.filter(({ label, hint }) => label.toLowerCase().includes(search) || hint.toLowerCase().includes(search))
  }, [courses, query, theme, toggle, navigate])

  const run = (command) => { close(); command.action() }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive((index) => Math.max(0, Math.min(index + 1, commands.length - 1))) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((index) => Math.max(index - 1, 0)) }
    else if (event.key === 'Enter' && commands[active]) { event.preventDefault(); run(commands[active]) }
  }

  return <Dialog.Root open={open} onOpenChange={(next) => { if (!next) close() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="editorial-overlay" />
      <Dialog.Content className="cmdk-panel" aria-describedby={undefined}
        onOpenAutoFocus={(event) => { event.preventDefault(); inputRef.current?.focus() }}
        onCloseAutoFocus={(event) => { event.preventDefault(); returnFocus.current?.focus() }}>
        <Dialog.Title className="cmdk-title">Quick search</Dialog.Title>
        <input ref={inputRef} className="cmdk-input" aria-label="Search courses and actions"
          placeholder="Search courses and actions…" value={query}
          onChange={(event) => { setQuery(event.target.value); setActive(0) }} onKeyDown={onKeyDown} />
        <div className="cmdk-list">
          {commands.length === 0 && <p className="cmdk-empty">No results</p>}
          {commands.map((command, index) => <button key={command.id} type="button"
            className={`cmdk-item${index === active ? ' active' : ''}`}
            onMouseEnter={() => setActive(index)} onClick={() => run(command)}>
            <span className="truncate">{command.label}</span>
            <small>{command.hint}</small>
          </button>)}
        </div>
        <div className="cmdk-footer"><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
