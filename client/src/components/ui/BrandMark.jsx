import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

const Strands = lazy(() => import('../react-bits/Strands/Strands'))
const colors = ['#d58a52', '#b36e3b', '#eac484', '#fff2d4', '#aee8c9', '#399477', '#155346']

export default function BrandMark({ size = 34, animated = false }) {
  const mark = useRef(null)
  const reducedMotion = useReducedMotion()
  const [seen, setSeen] = useState(false)
  const [ready, setReady] = useState(false)
  const shouldAnimate = animated && !reducedMotion

  useEffect(() => {
    if (!shouldAnimate || seen) return
    const element = mark.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect()
        setSeen(true)
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [seen, shouldAnimate])

  const showCanvas = shouldAnimate && seen

  return <span ref={mark} className="brand-mark" data-live={showCanvas && ready ? '' : undefined}
    style={{ '--brand-mark-size': `${size}px` }} aria-hidden="true">
    <img src="/text-to-learn-strands.png" width={size} height={size} alt="" />
    {showCanvas && <Suspense fallback={null}>
      <Strands colors={colors} speed={0.48} energy={0.82} amplitude={1.08} thickness={1.24}
        glassSize={1.12} rim={1.28} glow={1.06} interactive={false} clickPulse={false}
        intro={false} maxDevicePixelRatio={2} onReady={setReady} />
    </Suspense>}
  </span>
}
