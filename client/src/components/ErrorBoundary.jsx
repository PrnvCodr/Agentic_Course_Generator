import { Component } from 'react'

// App-wide error boundary — shows a graceful fallback instead of a blank screen.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="eb-wrap">
          <div className="eb-card">
            <div className="eb-icon">⚠</div>
            <h2 className="eb-title">Something went wrong</h2>
            <p className="eb-msg">{this.state.error?.message || 'An unexpected error occurred.'}</p>
            <div className="eb-actions">
              <button className="btn btn-primary" onClick={() => window.location.reload()}>Reload app</button>
              <button className="btn btn-ghost" onClick={() => this.setState({ error: null })}>Dismiss</button>
            </div>
          </div>
          <style>{`
            .eb-wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
            .eb-card { max-width: 440px; text-align: center; padding: 40px; background: var(--bg-glass); border: 1px solid var(--border-accent); border-radius: var(--radius-xl); backdrop-filter: blur(16px); display: flex; flex-direction: column; align-items: center; gap: 12px; }
            .eb-icon { font-size: 2.2rem; color: var(--error); }
            .eb-title { font-size: 1.3rem; }
            .eb-msg { color: var(--text-secondary); font-size: 0.9rem; }
            .eb-actions { display: flex; gap: 10px; margin-top: 12px; }
          `}</style>
        </div>
      )
    }
    return this.props.children
  }
}
