import { useId, useState } from 'react'
import { FileUp, Sparkles } from 'lucide-react'
import BorderGlow from './react-bits/BorderGlow/BorderGlow'
import StarBorder from './react-bits/StarBorder/StarBorder'
import ShinyText from './react-bits/ShinyText/ShinyText'
import { useMotionEffects } from '../hooks/useMotionEffects'

const examples = ['React hooks', 'System design fundamentals', 'SQL for data analysis']

export default function PromptForm({ onGenerate, onWorkspace, onCancel, loading, initialTopic = '' }) {
  const id = useId()
  const [topic, setTopic] = useState(initialTopic)
  const effects = useMotionEffects()
  const valid = topic.trim().length >= 3

  return <BorderGlow className="generator-frame" backgroundColor="var(--bg-card)" borderRadius={21} colors={['#FF6B00', '#C5F500', '#D94F00']} glowColor="25 100 65" fillOpacity={0.12}>
    <form className="generator-form" onSubmit={(event) => { event.preventDefault(); if (valid && !loading) onGenerate(topic.trim()) }}>
      <label htmlFor={id}>Course topic</label>
      <textarea id={id} value={topic} onChange={(event) => setTopic(event.target.value)} rows={3} minLength={3} maxLength={200} placeholder="What would you like to understand?" required disabled={loading} />
      <div className="field-meta"><span>Use a focused topic for a clearer curriculum.</span><span>{topic.length}/200</span></div>
      <div className="heading-actions">
        {effects
          ? <StarBorder type="submit" className="generator-submit" disabled={loading || !valid} color="#C5F500" backgroundColor="#C5F500" textColor="#0A0A08" radius={10}><Sparkles size={17} aria-hidden="true" />{loading ? 'Working…' : 'Generate course'}</StarBorder>
          : <button type="submit" className="btn btn-primary" disabled={loading || !valid}><Sparkles size={17} aria-hidden="true" />{loading ? 'Working…' : 'Generate course'}</button>}
        {onWorkspace && <button type="button" className="btn btn-secondary" disabled={loading || !valid} onClick={() => onWorkspace(topic.trim())}><FileUp size={17} aria-hidden="true" />Build from documents</button>}
        {loading && onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel request</button>}
      </div>
      {loading && <p role="status">{effects ? <ShinyText text="Preparing your course…" color="#E8DCC8" shineColor="#C5F500" speed={2.5} /> : 'Preparing your course…'}</p>}
      <div className="prompt-suggestions"><span>Try a topic</span>{examples.map((example) => <button type="button" key={example} disabled={loading} onClick={() => setTopic(example)}>{example}</button>)}</div>
    </form>
  </BorderGlow>
}
