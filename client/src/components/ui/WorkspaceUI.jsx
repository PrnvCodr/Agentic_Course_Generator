import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Sparkles } from 'lucide-react'
import SpotlightCard from '../react-bits/SpotlightCard/SpotlightCard'
import FadeContent from '../react-bits/FadeContent/FadeContent'
import { useMotionEffects } from '../../hooks/useMotionEffects'

export function EffectPanel({ children, className = '' }) {
  const effects = useMotionEffects()
  if (!effects) return <div className={`pane ${className}`}>{children}</div>
  return <SpotlightCard className={`pane ${className}`} spotlightColor="rgba(255, 107, 0, 0.16)" intensity={0.16} flare={false} proximity={0}>{children}</SpotlightCard>
}

export function SectionReveal({ children, className = '' }) {
  const effects = useMotionEffects()
  return effects
    ? <FadeContent className={className} duration={0.35} initialOpacity={0.72}>{children}</FadeContent>
    : <div className={className}>{children}</div>
}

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
  return <div className="progress-meter"><progress max="100" value={value} aria-label={label} /><span>{value}%</span></div>
}

export function CourseLink({ to, children, className = 'btn btn-secondary' }) {
  return <Link to={to} className={className}>{children}<ArrowRight size={16} aria-hidden="true" /></Link>
}

export function Skeleton({ label = 'Loading', rows = 3 }) {
  return <div className="pane skeleton-panel" role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => <span key={index} className="skeleton" aria-hidden="true" />)}
  </div>
}
