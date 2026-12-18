import { useRef } from 'react'
import { motion, useMotionValue, useSpring, useReducedMotion, AnimatePresence } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { categoryColor } from '../lib/categories'
import { formatDate, formatTimeRange, groupCode } from '../lib/format'

// The signature element of the app: a paper ticket with a holographic foil
// that catches the light as you move the pointer over it.
export default function Ticket({
  event,
  holder,
  ticketCode,
  stamp = null, // null | { label: 'ADMITTED', tone: 'mint' } | { label: 'USED', tone: 'rose' }
  scanning = false,
  tilt = true,
  className = '',
}) {
  const ref = useRef(null)
  const reduceMotion = useReducedMotion()
  const rotateX = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 })
  const rotateY = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 })
  const color = categoryColor(event.category)
  const canTilt = tilt && !reduceMotion

  function handlePointerMove(e) {
    if (!canTilt || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    rotateY.set((x - 0.5) * 16)
    rotateX.set((0.5 - y) * 12)
    ref.current.style.setProperty('--holo-x', String(Math.round(x * 100)))
    ref.current.style.setProperty('--holo-y', String(Math.round(y * 100)))
  }

  function handlePointerLeave() {
    rotateX.set(0)
    rotateY.set(0)
  }

  return (
    <div className={`[perspective:1200px] ${className}`}>
      <motion.div
        ref={ref}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative isolate flex flex-col overflow-hidden rounded-[22px] bg-paper text-ink shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7)] sm:flex-row"
      >
        {/* Main part */}
        <div className="relative flex flex-1 flex-col p-6 sm:p-7">
          <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: color }} />
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-sm font-bold">EventPass</span>
            <span
              className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
              style={{ background: `${color}26`, color: '#10163A' }}
            >
              {event.category}
            </span>
          </div>
          <h3 className="mt-5 font-display text-2xl leading-tight font-bold sm:text-[1.7rem]">{event.title}</h3>

          <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 text-sm">
            <div>
              <dt className="text-xs text-ink/55">Date</dt>
              <dd className="font-semibold">{formatDate(event.startsAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink/55">Time</dt>
              <dd className="font-semibold">{formatTimeRange(event.startsAt, event.endsAt)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-ink/55">Venue</dt>
              <dd className="font-semibold">{event.venue}</dd>
            </div>
            {holder && (
              <div className="col-span-2">
                <dt className="text-xs text-ink/55">Ticket holder</dt>
                <dd className="font-semibold">{holder}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* Perforation (vertical on desktop, horizontal on mobile) */}
        <div className="relative hidden text-ink/25 sm:block">
          <div className="perforation-y absolute inset-y-5 left-0" />
          <span className="absolute -top-3 -left-3 size-6 rounded-full bg-night" />
          <span className="absolute -bottom-3 -left-3 size-6 rounded-full bg-night" />
        </div>
        <div className="relative text-ink/25 sm:hidden">
          <div className="perforation-x absolute inset-x-5 top-0" />
          <span className="absolute -top-3 -left-3 size-6 rounded-full bg-night" />
          <span className="absolute -top-3 -right-3 size-6 rounded-full bg-night" />
        </div>

        {/* Stub with the QR code */}
        <div className="relative flex flex-col items-center justify-center gap-3 p-6 sm:w-56 sm:p-7">
          <div className="relative overflow-hidden rounded-xl bg-white p-2.5">
            <QRCodeSVG value={ticketCode} size={136} level="M" fgColor="#10163A" bgColor="#ffffff" />
            <AnimatePresence>
              {scanning && (
                <motion.div
                  key="laser"
                  className="absolute inset-x-0 h-0.5 bg-rose shadow-[0_0_14px_3px_rgb(255_90_110/0.7)]"
                  initial={{ top: '4%' }}
                  animate={{ top: ['4%', '94%', '4%'] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.3, ease: 'easeInOut', repeat: Infinity }}
                />
              )}
            </AnimatePresence>
          </div>
          <code className="text-center font-mono text-[11px] leading-relaxed font-bold tracking-wider text-ink/70">
            {groupCode(ticketCode)}
          </code>
        </div>

        {/* Holographic foil + glare */}
        <div className="holo-foil pointer-events-none absolute inset-0" aria-hidden />
        <div className="holo-glare pointer-events-none absolute inset-0" aria-hidden />

        {/* Rubber stamp */}
        <AnimatePresence>
          {stamp && (
            <motion.div
              key={stamp.label}
              initial={reduceMotion ? false : { scale: 2.4, opacity: 0, rotate: -24 }}
              animate={{ scale: 1, opacity: 1, rotate: -12 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18 }}
              className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-xl border-[5px] px-5 py-2 font-display text-3xl font-extrabold tracking-wide mix-blend-multiply sm:top-[64%] sm:left-[34%] ${
                stamp.tone === 'rose' ? 'border-rose text-rose' : 'border-[#17a86c] text-[#17a86c]'
              }`}
            >
              {stamp.label}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
