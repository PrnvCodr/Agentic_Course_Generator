import * as Progress from '@radix-ui/react-progress'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Sparkles } from 'lucide-react'

export function PageHeading({ eyebrow, title, description, children }) {
  return <header className="workspace-heading">
    <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p>{description}</p>}</div>
    {children && <div className="heading-actions">{children}</div>}
  </header>
}

export function EmptyPanel({ title, children, action, to = '/' }) {
  return <div className="pane empty-panel"><span className="panel-icon"><BookOpen size={22} aria-hidden="true" /></span>
    <h2>{title}</h2>{children && <p>{children}</p>}
    {action && <Link to={to} className="btn btn-primary"><Sparkles size={16} aria-hidden="true" />{action}</Link>}
  </div>
}

export function ProgressMeter({ value, label }) {
  return <div className="progress-meter"><Progress.Root className="progress-track" value={value} aria-label={label}><Progress.Indicator className="progress-indicator" style={{ width: `${value}%` }} /></Progress.Root><span>{value}%</span></div>
}

export function CourseLink({ to, children, className = 'btn btn-secondary' }) {
  return <Link to={to} className={className}>{children}<ArrowRight size={16} aria-hidden="true" /></Link>
}

export function Skeleton({ label = 'Loading', rows = 3 }) {
  return <div className="pane skeleton-panel" role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => <span key={index} className="skeleton" aria-hidden="true" />)}
  </div>
}
