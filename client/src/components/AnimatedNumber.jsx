import { useEffect, useRef } from 'react'
import { animate, useReducedMotion } from 'motion/react'

// Counts up to `value` when it first appears or changes.
export default function AnimatedNumber({ value, className = '' }) {
  const ref = useRef(null)
  const previous = useRef(0)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    if (reduceMotion) {
      node.textContent = value.toLocaleString('en-IN')
      previous.current = value
      return undefined
    }
    const controls = animate(previous.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        node.textContent = Math.round(v).toLocaleString('en-IN')
      },
    })
    previous.current = value
    return () => controls.stop()
  }, [value, reduceMotion])

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      0
    </span>
  )
}
