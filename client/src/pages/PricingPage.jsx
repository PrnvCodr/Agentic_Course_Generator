import { Link } from 'react-router-dom'
import { PageHeading } from '../components/ui/WorkspaceUI'

export default function PricingPage() {
  return <main className="page-container pricing-page">
    <PageHeading title="Pricing" description="Explore the free demo and preview a Course Generator Pass.">
      <Link className="btn btn-secondary" to="/">Back to Text-to-Learn</Link>
    </PageHeading>
    <div className="pricing-grid">
      <section className="pane pricing-card" aria-labelledby="demo-plan-title">
        <h2 id="demo-plan-title">Free demo</h2>
        <p>Work through sample lessons, take quizzes, and try the sample tutor.</p>
        <a className="btn btn-secondary" href="/demo">Explore the demo</a>
      </section>
      <section className="pane pricing-card" aria-labelledby="pass-plan-title">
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
    </div>
  </main>
}
