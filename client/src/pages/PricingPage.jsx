import { Link } from 'react-router-dom'
import ReflectiveCard from '../components/react-bits/ReflectiveCard/ReflectiveCard'
import { useTheme } from '../context/ThemeContext'
import ThemeToggle from '../components/ui/ThemeToggle'
import { PageHeading } from '../components/ui/WorkspaceUI'

export default function PricingPage() {
  const { theme } = useTheme()

  return <main className="page-container pricing-page">
    <PageHeading title="Pricing" description="Explore the free demo and preview a Course Generator Pass.">
      <ThemeToggle />
      <Link className="btn btn-secondary" to="/">Back to Text-to-Learn</Link>
    </PageHeading>
    <div className="pricing-grid">
      <section className="pane pricing-card" aria-labelledby="demo-plan-title">
        <h2 id="demo-plan-title">Free demo</h2>
        <p>Work through sample lessons, take quizzes, and try the sample tutor.</p>
        <a className="btn btn-secondary" href="/demo">Explore the demo</a>
      </section>
      <ReflectiveCard className="pricing-pass" theme={theme} width="100%" height="auto" radius={20}
        tint={theme === 'dark' ? '#9ebdab' : '#d3e0d2'} metalness={0.42} roughness={0.52}
        shine={0.38} warp={0.18} glare={0.14} bevel={2} tiltStrength={3} intro={false} webcam={false}
        style={{ '--rc-base': 'var(--bg-card)', '--rc-shadow': 'var(--shadow-sm)' }}>
        <section className="pricing-card" aria-labelledby="pass-plan-title">
          <h2 id="pass-plan-title">Course Generator Pass</h2>
          <p className="pricing-amount"><strong>₹299</strong> for 30 days</p>
          <p>The example plan includes AI-generated curricula and lessons, live tutoring, and Hinglish translation.</p>
          <details className="checkout-preview">
            <summary>Preview checkout</summary>
            <dl>
              <div><dt>Course Generator Pass · 30 days</dt><dd>₹299</dd></div>
              <div><dt>Amount due today</dt><dd>₹0</dd></div>
            </dl>
            <p>Demo checkout. Payments are disabled.</p>
          </details>
        </section>
      </ReflectiveCard>
    </div>
  </main>
}
