import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { leaveDemo } from '../utils/demo'
import { getBillingPlan, getBillingStatus, refreshBillingStatus, startBillingCheckout } from '../utils/api'
import { PageHeading, Skeleton } from '../components/ui/WorkspaceUI'
import ErrorMessage from '../components/ErrorMessage'

const price = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(amount / 100)
const date = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(value))

export default function PricingPage() {
  const { isAuthenticated, isDemo, canSignIn, loginWithRedirect, user } = useAuth()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const returned = pathname === '/pricing/return'
  const [plan, setPlan] = useState(null)
  const [account, setAccount] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (returned && search) navigate(pathname, { replace: true })
  }, [returned, pathname, search, navigate])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const { data } = await getBillingPlan(controller.signal)
        const readStatus = returned ? refreshBillingStatus : getBillingStatus
        const access = data.enabled && isAuthenticated && !isDemo ? (await readStatus(controller.signal)).data : null
        if (!controller.signal.aborted) {
          setPlan(data)
          setAccount(access)
        }
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message)
      }
    }
    void load()
    return () => controller.abort()
  }, [isAuthenticated, isDemo, user?.sub, returned, attempt])

  async function action(task) {
    setError('')
    setBusy(true)
    try { await task() }
    catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  const checkout = () => action(async () => {
    const { data } = await startBillingCheckout()
    if (data.url) window.location.assign(data.url)
    else setAccount(data)
  })
  const refresh = () => action(async () => setAccount((await refreshBillingStatus()).data))
  const signIn = () => action(() => loginWithRedirect({ appState: { returnTo: pathname } }))

  return <main className="page-container pricing-page">
    <PageHeading title="Pricing" description="Try a sample course for free or get a pass to create your own with live AI.">
      <Link className="btn btn-secondary" to="/">Back to Text-to-Learn</Link>
    </PageHeading>
    {error && <ErrorMessage message={error} onRetry={!plan ? () => { setError(''); setAttempt(attempt + 1) } : undefined} />}
    {plan === null ? (!error && <Skeleton label="Loading pricing" rows={3} />) : <div className="pricing-grid">
      <section className="pane pricing-card" aria-labelledby="demo-plan-title">
        <h2 id="demo-plan-title">Free demo</h2>
        <p>Work through sample lessons, take quizzes, and try the sample tutor.</p>
        <a className="btn btn-secondary" href="/demo">Explore the demo</a>
      </section>
      {plan.enabled && <section className="pane pricing-card" aria-labelledby="pass-plan-title">
        <h2 id="pass-plan-title">Course Generator Pass</h2>
        <p className="pricing-amount"><strong>{price(account?.pendingAmount ?? plan.amount, plan.currency)}</strong> for {plan.days} days</p>
        <p>Generate curricula and lessons, use the live tutor, and translate lesson text to Hinglish. Usage limits apply. The pass is a one-time payment with no automatic renewal.</p>
        {plan.testMode && <p role="status">Razorpay test checkout. No real payments are collected.</p>}
        {account?.active ? <>
          <p role="status">Your pass is active until {date(account.activeUntil)}.</p>
          <Link className="btn btn-primary" to="/">Create a course</Link>
        </> : isDemo ? (
          canSignIn ? <button type="button" className="btn btn-primary" onClick={leaveDemo}>Leave demo to buy a pass</button> :
            <p>Account sign-in is required to buy a pass.</p>
        ) : isAuthenticated ? <>
          {account?.pending && <p role="status">Payment is awaiting confirmation. If you’ve already paid, check the status before continuing.</p>}
          <div className="heading-actions">
            <button type="button" className={account?.pending ? 'btn btn-secondary' : 'btn btn-primary'} disabled={busy} onClick={checkout}>
              {account?.pending ? 'Continue to Razorpay' : 'Buy pass with Razorpay'}
            </button>
            {account?.pending && <button type="button" className="btn btn-primary" disabled={busy} onClick={refresh}>Check payment status</button>}
          </div>
        </> : <button type="button" className="btn btn-primary" disabled={busy} onClick={signIn}>Sign in to buy a pass</button>}
        {busy && <p role="status">Checking checkout…</p>}
      </section>}
    </div>}
  </main>
}
