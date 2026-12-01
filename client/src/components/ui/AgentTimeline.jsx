import { Activity } from 'lucide-react'
import AnimatedList from '../react-bits/AnimatedList/AnimatedList'
import DecryptedText from '../react-bits/DecryptedText/DecryptedText'
import { useMotionEffects } from '../../hooks/useMotionEffects'

export default function AgentTimeline({ timeline, open }) {
  const effects = useMotionEffects()
  if (!timeline?.length) return null
  const items = timeline.map(({ agent, detail }, index) => ({ id: index, title: agent, detail }))
  return <details className="agent-timeline" open={open}>
    <summary><Activity size={16} aria-hidden="true" /> Agent activity</summary>
    {effects ? <AnimatedList items={items} renderItem={(item) => <span className="timeline-entry"><strong>{item.title}</strong><span>{item.detail}</span></span>} width="100%" maxHeight={245} frame={false} selectOnHover={false} animation="fade" showGradients={false} animateOnce passive ariaLabel="Agent execution events" /> :
      <ol>{timeline.map(({ agent, detail }, index) => <li key={index}><strong>{agent}</strong><span>{detail}</span></li>)}</ol>}
  </details>
}

export function JobState({ children }) {
  const effects = useMotionEffects()
  return <span className="job-state">{effects ? <DecryptedText text={children} animateOn="view" speed={45} sequential maxIterations={4} /> : children}</span>
}
