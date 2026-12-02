import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useReducedMotion } from 'framer-motion'
import { ArrowUpRight, BookOpen, BrainCircuit, FileText, Sparkles } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useMotionEffects } from '../hooks/useMotionEffects'
import { useTheme } from '../context/ThemeContext'
import GooeyNav from '../components/react-bits/GooeyNav/GooeyNav'
import RotatingText from '../components/react-bits/RotatingText/RotatingText'
import GradientText from '../components/react-bits/GradientText/GradientText'
import GlitchText from '../components/react-bits/GlitchText/GlitchText'
import BorderGlow from '../components/react-bits/BorderGlow/BorderGlow'
import logo from '../assets/logo.png'
import './landing.css'

const StaggeredMenu = lazy(() => import('../components/react-bits/StaggeredMenu/StaggeredMenu'))
const LandingSections = lazy(() => import('./LandingSections'))
const TextType = lazy(() => import('../components/react-bits/TextType/TextType'))
const CrystalizedBall = lazy(() => import('../components/react-bits/CrystalizedBall/CrystalizedBall'))
const capabilities = ['Build a course', 'Ask your AI tutor', 'Learn from your notes', 'Practice and review']
const examples = ['System design fundamentals', 'React hooks', 'How neural networks learn']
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

const hasDeferredHash = () => ['#features', '#workflow'].includes(window.location.hash)
const getNavIndex = () => window.location.hash === '#features' ? 1 : 0
function subscribeNavHash(callback) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}
const navColors = ['#C5F500', '#E6FC86', '#9FCB00']
const navTheme = {
  '--gn-frame': 'var(--bg-glass)',
  '--gn-frame-edge': 'var(--border-normal)',
  '--gn-ink': 'var(--text-primary)',
  '--gn-muted': 'var(--text-secondary)',
}

function DeferredSections({ onBegin }) {
  const node = useRef(null)
  const [ready, setReady] = useState(hasDeferredHash)
  useEffect(() => {
    if (!node.current || ready) return
    const followHash = () => { if (hasDeferredHash()) setReady(true) }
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
  const { theme } = useTheme()
  const reducedMotion = useReducedMotion()
  const effects = useMotionEffects()
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, () => false)
  const navIndex = useSyncExternalStore(subscribeNavHash, getNavIndex, () => 0)
  const [topic, setTopic] = useState('')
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

  return <div className="public-site" id="top">
    <header className="public-header">
      <a className="wordmark" href="#top"><img src={logo} alt="" width="34" height="34" /><span>Text-to-Learn</span></a>
      {!mobile && <GooeyNav
        items={links}
        activeIndex={navIndex}
        className="public-gooey-nav"
        theme={theme}
        style={navTheme}
        color="#C5F500"
        activeTextColor="#171A05"
        colors={navColors}
        particleCount={12}
        spread={38}
      />}
      <div className="public-nav-actions"><button className="btn btn-ghost" onClick={() => begin()}>Sign in</button><a className="btn btn-primary" href="#start">Get started <ArrowUpRight size={16} aria-hidden="true" /></a></div>
      {mobile && <div className="public-mobile"><Suspense fallback={<a className="btn btn-secondary" href="/demo">Demo</a>}><StaggeredMenu items={mobileLinks} logoUrl={logo} colors={['#241C0A', '#FF6B00']} accentColor="#C5F500" menuButtonColor="#E8DCC8" displaySocials={false} displayItemNumbering={false} /></Suspense></div>}
    </header>
    <main id="main-content">
      <section className="public-hero" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <p className="eyebrow"><Sparkles size={15} aria-hidden="true" /> Your personal AI classroom</p>
          <h1 id="hero-heading">
            <GlitchText className="hero-glitch" mode="slices" trigger="always" speed={1} intensity={0.5}
              offset={6} shadowColors={['#FF6B00', '#C5F500']}>Learn anything.</GlitchText><br />
            {effects ? <GradientText colors={['#C5F500', '#FF6B00', '#C5F500']} animationSpeed={15}>Make it yours.</GradientText> : <span className="hero-accent">Make it yours.</span>}
          </h1>
          <p className="hero-description">Turn a topic or your own documents into a course you can actually work through. Study at your pace, practice with quizzes, and ask a tutor that cites your material.</p>
          <div className="hero-capabilities"><span className="signal" aria-hidden="true" />{effects ? <span aria-hidden="true"><RotatingText texts={capabilities} splitBy="words" rotationInterval={3500} staggerDuration={0.035} /></span> : capabilities[0]}</div>
          <div id="start" className="hero-start">
            <BorderGlow className="hero-prompt-frame" backgroundColor="var(--bg-card)" glowColor="25 100 65" colors={['#FF6B00','#C5F500','#D94F00']} borderRadius={19} fillOpacity={0.12} glowIntensity={0.35}>
              <form className="hero-prompt" onSubmit={begin}>
                <label htmlFor="landing-topic">What do you want to learn?</label>
                <div className="hero-prompt-row"><input id="landing-topic" autoComplete="off" value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="Enter a topic" maxLength={200} minLength={3} /><button type="submit" className="btn btn-primary" disabled={redirecting}>{redirecting ? 'Opening sign-in…' : 'Start learning'}<ArrowUpRight size={17} aria-hidden="true" /></button></div>
              </form>
            </BorderGlow>
            <div className="hero-examples"><span>Try</span>{examples.map((example) => <button key={example} type="button" onClick={() => setTopic(example)}>{example}</button>)}</div>
            {effects && <div className="hero-type" aria-hidden="true"><Suspense fallback={null}><TextType text={examples} prefix="Try a topic: " typingSpeed={41} pauseDuration={4200} startOnVisible /></Suspense></div>}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
        <figure className="hero-figure">
          <div className="hero-ball" aria-hidden="true">
            {!reducedMotion && <Suspense fallback={null}>
              <CrystalizedBall preset="ember" color="#FF6B00" theme={theme} size={0.73}
                particleCount={mobile ? 2200 : 5600} fill={0.48} interactive={effects} intro={false} />
            </Suspense>}
          </div>
          <figcaption><span className="hero-figure-icon"><BookOpen size={21} aria-hidden="true" /></span><span><strong>From curiosity to curriculum</strong><small>Courses · tutoring · source citations</small></span></figcaption>
        </figure>
      </section>
      <div className="public-entry"><FileText size={18} aria-hidden="true" /><span>See how a course works with sample lessons and quizzes.</span><a href="/demo">Explore the demo <ArrowUpRight size={15} aria-hidden="true" /></a></div>
      <DeferredSections onBegin={() => begin()} />
    </main>
    <footer className="public-footer">
      <a className="wordmark" href="#top"><img src={logo} alt="" width="32" height="32" />Text-to-Learn</a>
      <nav aria-label="Footer"><a href="#features">Features</a><a href="/demo">Demo</a><a href="/dashboard">Dashboard</a><a href="https://github.com/PrnvCodr/Agentic_Course_Generator">GitHub <ArrowUpRight size={14} aria-hidden="true" /></a></nav>
      <BrainCircuit aria-hidden="true" size={20} />
    </footer>
  </div>
}
