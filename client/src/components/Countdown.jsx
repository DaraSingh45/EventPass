import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

function remaining(target) {
  const ms = Math.max(new Date(target).getTime() - Date.now(), 0)
  return {
    days: Math.floor(ms / 86400000),
    hours: Math.floor((ms / 3600000) % 24),
    minutes: Math.floor((ms / 60000) % 60),
    seconds: Math.floor((ms / 1000) % 60),
  }
}

// Each digit group rolls over like a departure board when it changes.
function Unit({ value, label }) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-11 w-full overflow-hidden rounded-xl bg-night-3">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={value}
            initial={{ y: '-100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="absolute inset-0 grid place-items-center font-display text-2xl font-bold tabular-nums"
          >
            {String(value).padStart(2, '0')}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="mt-1.5 text-xs text-haze">{label}</span>
    </div>
  )
}

export default function Countdown({ to }) {
  const [time, setTime] = useState(() => remaining(to))

  useEffect(() => {
    const timer = setInterval(() => setTime(remaining(to)), 1000)
    return () => clearInterval(timer)
  }, [to])

  return (
    <div>
      <p className="text-sm text-mist">Starts in</p>
      <div className="mt-2 grid grid-cols-4 gap-2">
        <Unit value={time.days} label="days" />
        <Unit value={time.hours} label="hours" />
        <Unit value={time.minutes} label="mins" />
        <Unit value={time.seconds} label="secs" />
      </div>
    </div>
  )
}
