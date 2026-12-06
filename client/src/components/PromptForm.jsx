import { useId, useState } from 'react'
import { FileUp } from 'lucide-react'
import BorderGlow from './react-bits/BorderGlow/BorderGlow'
import PromptBar from './react-bits/PromptBar/PromptBar'
import ShinyText from './react-bits/ShinyText/ShinyText'
import { useMotionEffects } from '../hooks/useMotionEffects'

const examples = ['React hooks', 'System design fundamentals', 'SQL for data analysis']

export default function PromptForm({ onGenerate, onWorkspace, onCancel, loading, initialTopic = '' }) {
  const id = useId()
  const [topic, setTopic] = useState(initialTopic)
  const effects = useMotionEffects()
  const valid = topic.trim().length >= 3

  return <BorderGlow className="generator-frame" backgroundColor="var(--bg-card)" borderRadius={21} colors={['#FF6B00', '#C5F500', '#D94F00']} glowColor="25 100 65" fillOpacity={0.12}>
    <div className="generator-form">
      <label htmlFor={id}>Course topic</label>
      <PromptBar id={id} value={topic} onValueChange={setTopic} placeholder="What would you like to understand?"
        width="100%" minLength={3} maxLength={200} sendLabel="Generate course" sendText="Generate course"
        busy={loading} stopLabel="Cancel request" onSend={(value) => onGenerate(value)} onStop={onCancel} />
      <div className="field-meta"><span>Use a focused topic for a clearer curriculum.</span><span>{topic.length}/200</span></div>
      {onWorkspace && <div className="heading-actions"><button type="button" className="btn btn-secondary" disabled={loading || !valid} onClick={() => onWorkspace(topic.trim())}><FileUp size={17} aria-hidden="true" />Build from documents</button></div>}
      {loading && <p role="status">{effects ? <ShinyText text="Preparing your course…" color="#E8DCC8" shineColor="#C5F500" speed={2.5} /> : 'Preparing your course…'}</p>}
      <div className="prompt-suggestions"><span>Try a topic</span>{examples.map((example) => <button type="button" key={example} disabled={loading} onClick={() => setTopic(example)}>{example}</button>)}</div>
    </div>
  </BorderGlow>
}
