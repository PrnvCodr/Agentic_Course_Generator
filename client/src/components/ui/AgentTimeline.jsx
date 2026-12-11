import { Activity } from 'lucide-react'

export default function AgentTimeline({ timeline, open }) {
  if (!timeline?.length) return null

  return <details className="agent-timeline" open={open}>
    <summary><Activity size={16} aria-hidden="true" /> Agent activity</summary>
    <ol>{timeline.map(({ agent, detail }, index) => <li key={index}><strong>{agent}</strong><span>{detail}</span></li>)}</ol>
  </details>
}
