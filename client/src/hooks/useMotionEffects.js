import { useSyncExternalStore } from 'react'

const query = '(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)'
const snapshot = () => matchMedia(query).matches
function subscribe(callback) {
  const media = matchMedia(query)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

export function useMotionEffects() {
  return useSyncExternalStore(subscribe, snapshot, () => false)
}
