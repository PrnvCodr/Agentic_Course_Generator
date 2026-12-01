import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BookOpen, BrainCircuit, Code2, FileText, Layers3, Play, Sparkles } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useMotionEffects } from '../hooks/useMotionEffects'
import PillNav from '../components/react-bits/PillNav/PillNav'
import RotatingText from '../components/react-bits/RotatingText/RotatingText'
import GradientText from '../components/react-bits/GradientText/GradientText'
import BorderGlow from '../components/react-bits/BorderGlow/BorderGlow'
import logo from '../assets/logo.png'
import './landing.css'

const StaggeredMenu = lazy(() => import('../components/react-bits/StaggeredMenu/StaggeredMenu'))
const LandingSections = lazy(() => import('./LandingSections'))
const capabilities = ['Build a course', 'Ask your AI tutor', 'Learn from your notes', 'Practice and review']
const examples = [
  { label: 'Learning DSA', topic: 'Data structures and algorithms for beginners' },
  { label: 'React hooks', topic: 'React hooks' },
  { label: 'System design', topic: 'System design fundamentals' },
  { label: 'Exam revision', topic: 'Active recall and spaced repetition for exam revision' },
]
const links = [{ label: 'Home', href: '#top' }, { label: 'Features', href: '#features' }, { label: 'My Courses', href: '/courses' }, { label: 'Dashboard', href: '/dashboard' }]
const mobileLinks = [...links, { label: 'Get started', href: '#start' }, { label: 'Sign in', href: '/courses' }, { label: 'Explore demo', href: '/demo' }]
  .map(({ label, href }) => ({ label, link: href }))

const mobileQuery = '(max-width: 900px)'
const mobileSnapshot = () => matchMedia(mobileQuery).matches
function subscribeMobile(callback) {
  const media = matchMedia(mobileQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

function DeferredSections({ onBegin }) {
  const node = useRef(null)
  const [ready, setReady] = useState(() => window.location.hash === '#features')
  useEffect(() => {
    if (!node.current || ready) return
    const followHash = () => { if (window.location.hash === '#features') setReady(true) }
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setReady(true)
    }, { rootMargin: '160px' })
    watch.observe(node.current)
    window.addEventListener('hashchange', followHash)
    return () => { watch.disconnect(); window.removeEventListener('hashchange', followHash) }
  }, [ready])
  return <div ref={node} className={ready ? undefined : 'public-lower-placeholder'} id={ready ? undefined : 'features'}>
    {ready && <Suspense fallback={<div className="public-lower-placeholder" />}><LandingSections onBegin={onBegin} /></Suspense>}
  </div>
}

export default function LandingPage() {
  const { safeLogin } = useAuth()
  const effects = useMotionEffects()
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, () => false)
  const [topic, setTopic] = useState('')
  const topicField = useRef(null)
  const [error, setError] = useState(() => new URLSearchParams(window.location.search).has('error') ? 'Sign-in was interrupted. Please try again.' : '')
  const [redirecting, setRedirecting] = useState(false)

  async function begin(event) {
    event?.preventDefault()
    if (redirecting) return
    setError('')
    if (topic.trim().length >= 3) sessionStorage.setItem('ttl_topic_draft', topic.trim())
    setRedirecting(true)
    try { await safeLogin() }
    catch { setError('Sign-in is temporarily unavailable. Please try again.'); setRedirecting(false) }
  }

  function chooseTopic(value) {
    setTopic(value)
    topicField.current?.focus()
  }

  return <div className="public-site" id="top">
    <header className="public-header">
      <a className="wordmark" href="#top"><img src={logo} alt="" width="36" height="36" /><span>Text-to-Learn</span></a>
      {!mobile && <PillNav items={links} className="public-pill" collapse="never" layout="center" intro={false} style={{ '--pn-tile': 'transparent', '--pn-strong': 'var(--landing-ink)', '--pn-ring': 'var(--landing-hot)', '--pn-solid': 'transparent', '--pn-surface': 'transparent', '--pn-shadow': 'none', '--pn-tile-rim': 'none' }} surface="glass" highlightColor="#FF6B00" highlightTextColor="#0A0A08" textColor="var(--landing-muted)" activeHref="#top" />}
      <div className="public-nav-actions"><button className="btn btn-ghost" type="button" onClick={() => begin()}>Sign in</button><a className="btn public-button" href="#start">Get started</a></div>
      {mobile && <div className="public-mobile"><Suspense fallback={<a className="btn public-button" href="/demo">Demo</a>}><StaggeredMenu items={mobileLinks} logoUrl={logo} colors={['#241C0A', '#FF6B00']} accentColor="#FF6B00" menuButtonColor="#E8DCC8" displaySocials={false} displayItemNumbering={false} /></Suspense></div>}
    </header>
    <main id="main-content">
      <div className="landing-stage">
        <div className="landing-grid" aria-hidden="true" />
        <section className="public-hero" aria-labelledby="hero-heading">
          <p className="hero-label"><span><Sparkles size={15} aria-hidden="true" /></span> Your personal AI classroom</p>
          <h1 id="hero-heading">Turn any topic into<br className="hero-break" /> {effects ? <GradientText className="hero-gradient" colors={['#FFD5A4', '#FF6B00', '#FF9A55', '#FFD5A4']} animationSpeed={13}>a complete course.</GradientText> : <span className="hero-accent">a complete course.</span>}</h1>
          <p className="hero-description">Go from a question or a stack of notes to structured lessons, quizzes, and an AI tutor that shows its sources.</p>
          <div id="start" className="hero-start">
            <BorderGlow className="hero-prompt-frame" backgroundColor="#17100D" glowColor="24 100 60" colors={['#FF6B00','#F9B372','#D94F00']} borderRadius={23} glowRadius={25} fillOpacity={0.13} glowIntensity={0.53}>
              <form className="hero-prompt" onSubmit={begin}>
                <label htmlFor="landing-topic">What do you want to learn?</label>
                <div className="hero-prompt-row">
                  <div className="hero-field"><Code2 size={19} aria-hidden="true" /><input ref={topicField} id="landing-topic" autoComplete="off" value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="Enter a topic" maxLength={200} minLength={3} /></div>
                  <button type="submit" className="btn public-button hero-submit" disabled={redirecting}><Sparkles size={17} aria-hidden="true" />{redirecting ? 'Opening sign-in…' : 'Start learning'}</button>
                </div>
              </form>
            </BorderGlow>
            <div className="hero-examples"><span>Try</span>{examples.map(({ label, topic }) => <button type="button" key={label} onClick={() => chooseTopic(topic)}>{label}</button>)}</div>
            {error && <p className="hero-error" role="alert">{error}</p>}
          </div>
          <div className="hero-secondary">
            <a href="/demo" className="btn demo-link"><Play size={15} aria-hidden="true" />Explore the demo</a>
            {effects && <span className="hero-rotator" aria-hidden="true"><RotatingText texts={capabilities} splitBy="words" rotationInterval={3600} staggerDuration={0.035} /></span>}
          </div>
        </section>
        <div className="hero-feature-rail" aria-label="Learning tools">
          <div><Layers3 size={19} aria-hidden="true" />Structured courses</div><div><FileText size={19} aria-hidden="true" />Learn from PDFs</div><div><BrainCircuit size={19} aria-hidden="true" />Tutor with citations</div>
        </div>
      </div>
      <DeferredSections onBegin={() => begin()} />
      <section className="public-section public-showcase" aria-labelledby="demo-preview-heading">
        <div><p className="eyebrow"><BookOpen size={17} aria-hidden="true" /> Course preview</p><h2 id="demo-preview-heading">See what a course feels like.</h2><p>Open a sample lesson, try the tutor, and see your progress in the demo.</p><a href="/demo" className="btn public-button"><Play size={15} aria-hidden="true" />Open sample workspace</a></div>
        <img src="/classroom-hero-768.webp" srcSet="/classroom-hero-480.webp 480w, /classroom-hero-768.webp 768w, /classroom-hero-1120.webp 1120w" sizes="(max-width: 710px) 90vw, 42vw" width="1120" height="840" loading="lazy" decoding="async" alt="" />
      </section>
    </main>
    <footer className="public-footer">
      <a className="wordmark" href="#top"><img src={logo} alt="" width="32" height="32" />Text-to-Learn</a>
      <nav aria-label="Footer"><a href="#features">Features</a><a href="/demo">Demo</a><a href="/dashboard">Dashboard</a><a href="https://github.com/PrnvCodr/Agentic_Course_Generator">GitHub</a></nav>
    </footer>
  </div>
}
