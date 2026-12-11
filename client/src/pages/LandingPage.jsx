import { useState, useSyncExternalStore } from 'react'
import { ArrowDown, ArrowRight, BookOpen, Check } from 'lucide-react'
import PillNav from '../components/react-bits/PillNav/PillNav'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../context/ThemeContext'
import PromptComposer from '../components/ui/PromptComposer'
import LandingSections from './LandingSections'
import { CardBody, CardContainer, CardItem } from '../components/ui/3d-card'
import ThemeToggle from '../components/ui/ThemeToggle'
import BrandMark from '../components/ui/BrandMark'
import './landing.css'

const examples = ['System design', 'React hooks', 'Neural networks']
const links = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#workflow' },
  { label: 'My courses', href: '/courses' },
  { label: 'Pricing', href: '/pricing' },
]
const mobileLinks = [{ label: 'Try the demo', href: '/demo' }, { label: 'Sign in', action: 'sign-in' }]

const mobileQuery = '(max-width: 960px)'
const isMobile = () => matchMedia(mobileQuery).matches
const currentHash = () => window.location.hash

function subscribeViewport(callback) {
  const media = matchMedia(mobileQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

function subscribeHash(callback) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

const sampleLessons = ['How to break down a new topic', 'Practice with an example', 'Check what you remember']

export default function LandingPage() {
  const { safeLogin } = useAuth()
  const { theme } = useTheme()
  const mobile = useSyncExternalStore(subscribeViewport, isMobile, () => false)
  const activeHref = useSyncExternalStore(subscribeHash, currentHash, () => '')
  const [topic, setTopic] = useState('')
  const [error, setError] = useState(() => new URLSearchParams(window.location.search).has('error') ? 'Sign-in was interrupted. Please try again.' : '')
  const [redirecting, setRedirecting] = useState(false)

  async function begin(value = topic.trim()) {
    if (redirecting) return
    setError('')
    if (value.length >= 3) sessionStorage.setItem('ttl_topic_draft', value)
    setRedirecting(true)
    try {
      await safeLogin()
    } catch {
      setError('Sign-in is temporarily unavailable. Please try again.')
      setRedirecting(false)
    }
  }

  return <div className="public-site" id="top">
    <header className="public-header">
      <a className="wordmark" href="#top"><BrandMark size={34} animated /><span>Text-to-Learn</span></a>
      <div className="public-header-nav">
        <PillNav items={links} mobileItems={mobileLinks} activeHref={activeHref}
          ariaLabel="Main navigation" theme={theme} layout="joined" size="md" surface="solid"
          itemStyle="plain" hoverEffect="glide" indicator="pill" bounce={0.18} stretch={0.3}
          barColor="var(--bg-card)" textColor="var(--text-primary)" highlightColor="var(--accent)"
          highlightTextColor="var(--accent-on)" collapse={mobile ? 'always' : 'never'} intro={false}
          style={{ '--pn-text': 'var(--text-secondary)', '--pn-edge': 'var(--border-normal)', '--pn-rim': 'transparent', '--pn-ring': 'var(--accent-ink)', '--pn-shadow': 'var(--shadow-sm)', '--pn-pill-shadow': 'none', '--pn-row-hover': 'var(--accent-subtle)' }}
          onItemClick={(item) => { if (item.action === 'sign-in') begin() }} />
      </div>
      <div className="public-header-actions">
        <ThemeToggle />
        <div className="public-nav-actions">
          <button className="btn btn-ghost" type="button" onClick={() => begin()}>Sign in</button>
          <a className="btn btn-primary" href="/demo">Try the demo <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
      </div>
    </header>

    <main>
      <section className="public-hero" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <h1 id="hero-heading">Follow your curiosity.<br /><em>Make it a course.</em></h1>
          <p className="hero-description">Turn a topic or your own notes into a course you can work through at your pace, with practice quizzes and a tutor that cites your sources.</p>
          <div id="start" className="hero-start">
            <label htmlFor="landing-topic">What would you like to learn?</label>
            <PromptComposer id="landing-topic" value={topic} onValueChange={setTopic} placeholder="Enter a topic"
              minLength={3} maxLength={200} maxRows={3} disabled={redirecting}
              sendLabel="Start learning" sendText={redirecting ? 'Opening sign-in…' : 'Start learning'} onSend={begin} />
            <div className="hero-examples"><span>Try a topic</span>{examples.map((example) => <button key={example} type="button" disabled={redirecting} onClick={() => setTopic(example)}>{example}</button>)}</div>
            {error && <p role="alert">{error}</p>}
          </div>
        </div>

        <CardContainer containerClassName="sample-perspective block min-w-0 py-0" className="sample-tilt block">
          <CardBody as="aside" className="sample-course h-auto w-full" aria-labelledby="sample-title">
            <div className="sample-cover">
              <CardItem translateZ={26}><BookOpen size={27} strokeWidth={1.45} aria-hidden="true" /></CardItem>
              <CardItem as="span" translateZ={36}>Sample course</CardItem>
              <CardItem as="h2" id="sample-title" translateZ={60}>Active Recall</CardItem>
              <CardItem as="p" translateZ={43}>Learn how to remember what you study.</CardItem>
            </div>
            <CardItem as="ol" className="sample-lessons w-full" translateZ={18}>
              {sampleLessons.map((lesson, index) => <li key={lesson}><span>{String(index + 1).padStart(2, '0')}</span>{lesson}{index === 0 && <Check size={16} aria-hidden="true" />}</li>)}
            </CardItem>
            <CardItem as="a" className="sample-link w-full" href="/demo" translateZ={20}>
              Explore the sample <ArrowRight size={17} aria-hidden="true" />
            </CardItem>
          </CardBody>
        </CardContainer>
      </section>
      <a className="features-link" href="#features"><ArrowDown size={16} aria-hidden="true" /> See what’s inside</a>
      <LandingSections />
    </main>

    <footer className="public-footer">
      <a className="wordmark" href="#top"><BrandMark size={32} />Text-to-Learn</a>
      <nav aria-label="Footer"><a href="#features">Features</a><a href="/demo">Demo</a><a href="/dashboard">Dashboard</a><a href="https://github.com/PrnvCodr/Agentic_Course_Generator">GitHub</a></nav>
    </footer>
  </div>
}
