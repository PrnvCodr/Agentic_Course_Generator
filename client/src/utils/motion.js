// Shared Framer Motion variants & transitions for a cohesive, premium feel.

export const easeOut = [0.22, 1, 0.36, 1]
export const spring = { type: 'spring', stiffness: 320, damping: 26, mass: 0.7 }
export const softSpring = { type: 'spring', stiffness: 210, damping: 24 }

// Page-level enter/exit — used with AnimatePresence in App.jsx
export const pageVariants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.42, ease: easeOut, when: 'beforeChildren', staggerChildren: 0.06 } },
  exit: { opacity: 0, y: -12, transition: { duration: 0.22, ease: easeOut } },
}

// Stagger containers
export const staggerContainer = {
  initial: {},
  animate: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
}
export const staggerFast = {
  initial: {},
  animate: { transition: { staggerChildren: 0.045 } },
}

// Item variants
export const fadeUp = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: easeOut } },
}
export const fadeUpSm = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4, ease: easeOut } },
}
export const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.45 } },
}
export const scaleIn = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1, transition: { duration: 0.4, ease: easeOut } },
}
export const slideInLeft = {
  initial: { opacity: 0, x: -18 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.45, ease: easeOut } },
}

// Interaction presets
export const hoverLift = {
  whileHover: { y: -6, transition: spring },
  whileTap: { scale: 0.985 },
}
export const pressable = {
  whileHover: { scale: 1.03, transition: spring },
  whileTap: { scale: 0.96 },
}

// Accordion body expand/collapse
export const collapse = {
  initial: { height: 0, opacity: 0 },
  animate: { height: 'auto', opacity: 1, transition: { duration: 0.34, ease: easeOut } },
  exit: { height: 0, opacity: 0, transition: { duration: 0.24, ease: easeOut } },
}
