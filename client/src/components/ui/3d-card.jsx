import { createContext, useContext, useRef, useState } from 'react'
import { cn } from '../../utils/classNames'

const MouseEnterContext = createContext(undefined)

export function CardContainer({ children, className, containerClassName }) {
  const cardRef = useRef(null)
  const [isMouseEntered, setIsMouseEntered] = useState(false)

  function handlePointerMove(event) {
    const card = cardRef.current
    if (!card || event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // Measure the stationary outer container so tilt never affects the next measurement.
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - left - width / 2) / 25
    const y = (event.clientY - top - height / 2) / 25
    card.style.transform = `rotateY(${x}deg) rotateX(${y}deg)`
  }

  function reset() {
    setIsMouseEntered(false)
    if (cardRef.current) cardRef.current.style.transform = 'rotateY(0deg) rotateX(0deg)'
  }

  return <MouseEnterContext.Provider value={[isMouseEntered, setIsMouseEntered]}>
    <div className={cn('py-20 flex items-center justify-center', containerClassName)}
      style={{ perspective: '1000px' }}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && !matchMedia('(prefers-reduced-motion: reduce)').matches) setIsMouseEntered(true)
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={reset}
      onPointerCancel={reset}>
      <div ref={cardRef}
        className={cn('flex items-center justify-center relative transition-all duration-200 ease-linear', className)}
        style={{ transformStyle: 'preserve-3d' }}>
        {children}
      </div>
    </div>
  </MouseEnterContext.Provider>
}

export function CardBody({ as: Tag = 'div', children, className, ...props }) {
  return <Tag className={cn('h-96 w-96 [transform-style:preserve-3d] [&>*]:[transform-style:preserve-3d]', className)} {...props}>
    {children}
  </Tag>
}

export function CardItem({
  as: Tag = 'div', children, className, translateX = 0, translateY = 0, translateZ = 0,
  rotateX = 0, rotateY = 0, rotateZ = 0, style, ...props
}) {
  const [isMouseEntered] = useMouseEnter()
  const transform = isMouseEntered
    ? `translateX(${translateX}px) translateY(${translateY}px) translateZ(${translateZ}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`
    : 'translateX(0px) translateY(0px) translateZ(0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)'

  return <Tag className={cn('w-fit transition duration-200 ease-linear', className)} style={{ ...style, transform }} {...props}>
    {children}
  </Tag>
}

// eslint-disable-next-line react-refresh/only-export-components -- consumer hook is colocated with its provider.
export function useMouseEnter() {
  const context = useContext(MouseEnterContext)
  if (context === undefined) throw new Error('useMouseEnter must be used inside CardContainer')
  return context
}
