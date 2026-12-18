import { motion } from 'motion/react'

// A bar that fills to show how many seats are taken.
export default function SeatMeter({ registered, capacity, compact = false }) {
  const ratio = capacity ? Math.min(registered / capacity, 1) : 0
  const left = Math.max(capacity - registered, 0)
  const color = ratio >= 1 ? 'bg-rose' : ratio >= 0.85 ? 'bg-marigold' : 'bg-mint'

  let label = `${left} of ${capacity} seats left`
  if (left === 0) label = 'Sold out'
  else if (left <= 5) label = `Only ${left} ${left === 1 ? 'seat' : 'seats'} left`

  return (
    <div>
      <div className={`flex items-baseline justify-between ${compact ? 'text-xs' : 'text-sm'}`}>
        <span className={left <= 5 ? 'font-semibold text-marigold' : 'text-mist'}>{label}</span>
        {!compact && <span className="text-haze">{registered} registered</span>}
      </div>
      <div className={`mt-2 overflow-hidden rounded-full bg-night-3 ${compact ? 'h-1.5' : 'h-2'}`}>
        <motion.div
          className={`h-full rounded-full ${color}`}
          initial={{ width: 0 }}
          animate={{ width: `${ratio * 100}%` }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  )
}
