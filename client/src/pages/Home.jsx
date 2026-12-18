import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { RotateCcw, ScanLine, ShieldCheck, Users } from 'lucide-react'
import api from '../api/client'
import Ticket from '../components/Ticket'
import EventCard, { EventCardSkeleton } from '../components/EventCard'
import { LinkButton, Badge } from '../components/ui'
import { useAuth } from '../context/AuthContext'

const demoEvent = {
  title: 'Spring Fest Night: Live Indie Concert',
  category: 'Music',
  venue: 'Open Air Theatre',
  startsAt: new Date(new Date().setHours(18, 0, 0, 0)).toISOString(),
  endsAt: new Date(new Date().setHours(22, 0, 0, 0)).toISOString(),
}

// Hero: a ticket gets scanned at the gate and stamped. Plays once on load;
// click the ticket to replay it.
function GateDemo() {
  const reduceMotion = useReducedMotion()
  const [phase, setPhase] = useState(reduceMotion ? 'admitted' : 'idle')
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (reduceMotion) return undefined
    setPhase('idle')
    const timers = [setTimeout(() => setPhase('scanning'), 900), setTimeout(() => setPhase('admitted'), 3000)]
    return () => timers.forEach(clearTimeout)
  }, [run, reduceMotion])

  return (
    <div className="relative">
      <motion.div
        initial={reduceMotion ? false : { y: -40, opacity: 0, rotate: -4 }}
        animate={{ y: 0, opacity: 1, rotate: -3 }}
        transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.15 }}
      >
        <button
          type="button"
          onClick={() => setRun((r) => r + 1)}
          className="block w-full cursor-pointer text-left"
          aria-label="Replay the ticket scan animation"
        >
          <Ticket
            event={demoEvent}
            holder="Priya Verma"
            ticketCode="EP-7C2E19A04BD3F58E6A1C0D9B44E2F7A1"
            scanning={phase === 'scanning'}
            stamp={phase === 'admitted' ? { label: 'ADMITTED', tone: 'mint' } : null}
          />
        </button>
      </motion.div>

      <div className="mt-6 flex items-center justify-between gap-4 px-1 text-sm">
        <span className="flex items-center gap-2 text-mist">
          {phase === 'admitted' ? (
            <>
              <span className="size-2 rounded-full bg-mint" /> Entry allowed, 6:02 PM, Gate 2
            </>
          ) : phase === 'scanning' ? (
            <>
              <ScanLine className="size-4 text-rose" /> Scanning at the gate…
            </>
          ) : (
            <>
              <span className="size-2 rounded-full bg-haze" /> Ticket ready
            </>
          )}
        </span>
        <button
          onClick={() => setRun((r) => r + 1)}
          className="flex items-center gap-1.5 text-haze transition-colors hover:text-paper"
        >
          <RotateCcw className="size-3.5" /> Replay
        </button>
      </div>
    </div>
  )
}

const steps = [
  {
    title: 'Publish the event',
    body: 'Organisers set the venue, time and number of seats. The event page is live straight away.',
  },
  {
    title: 'Students grab a seat',
    body: 'One tap to register. Everyone gets a QR ticket, and seats can never be oversold.',
  },
  {
    title: 'Scan at the gate',
    body: "Volunteers scan tickets with a phone camera. A ticket works once, so screenshots can't be shared around.",
  },
]

const gateLog = [
  { name: 'Aarav Sharma', time: '6:02 PM', result: 'Admitted', tone: 'success' },
  { name: 'Diya Patel', time: '6:02 PM', result: 'Admitted', tone: 'success' },
  { name: 'Aarav Sharma', time: '6:04 PM', result: 'Already used at 6:02 PM', tone: 'danger' },
  { name: 'Kabir Mehta', time: '6:05 PM', result: 'Admitted', tone: 'success' },
  { name: 'Unknown code', time: '6:07 PM', result: 'Not a valid ticket', tone: 'danger' },
]

export default function Home() {
  const { user, isOrganizer } = useAuth()
  const [events, setEvents] = useState(null)

  useEffect(() => {
    api
      .get('/events', { params: { limit: 4 } })
      .then(({ data }) => setEvents(data.events))
      .catch(() => setEvents([]))
  }, [])

  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-14 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
        <div>
          <h1 className="text-5xl leading-[0.98] font-extrabold sm:text-6xl lg:text-7xl">
            Your fest&rsquo;s front gate, sorted.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-mist">
            Publish an event, let students grab a seat, and scan QR tickets at the entrance. Every seat is counted, and
            every ticket gets in exactly once.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <LinkButton to="/events" size="lg">
              Find an event
            </LinkButton>
            {!user && (
              <LinkButton to="/register?role=organizer" variant="secondary" size="lg">
                Host an event
              </LinkButton>
            )}
            {isOrganizer && (
              <LinkButton to="/dashboard/new" variant="secondary" size="lg">
                Create an event
              </LinkButton>
            )}
          </div>
        </div>
        <GateDemo />
      </section>

      {/* How it works: a real sequence, so it is numbered */}
      <section className="border-y border-line/60 bg-night-2/40">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="max-w-xl text-3xl font-bold sm:text-4xl">From announcement to entry in three steps</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            {steps.map((step, i) => (
              <li key={step.title} className="relative">
                <div className="flex items-center gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full border border-marigold/50 font-display text-lg font-bold text-marigold">
                    {i + 1}
                  </span>
                  {i < steps.length - 1 && <span className="perforation-x hidden flex-1 text-line md:block" />}
                </div>
                <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-mist">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Upcoming events */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl font-bold sm:text-4xl">Happening soon</h2>
          <LinkButton to="/events" variant="ghost">
            See all events
          </LinkButton>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {events === null && Array.from({ length: 4 }, (_, i) => <EventCardSkeleton key={i} />)}
          {events?.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
          {events?.length === 0 && (
            <p className="text-mist md:col-span-2">
              No upcoming events yet. {isOrganizer ? 'Create the first one from your dashboard.' : 'Check back soon.'}
            </p>
          )}
        </div>
      </section>

      {/* Why the gate never jams */}
      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-10 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="text-3xl font-bold sm:text-4xl">Built for the rush at the gate</h2>
          <div className="mt-8 space-y-7">
            <div className="flex gap-4">
              <ShieldCheck className="mt-1 size-6 shrink-0 text-mint" />
              <div>
                <h3 className="text-lg font-semibold">One ticket, one entry</h3>
                <p className="mt-1 leading-relaxed text-mist">
                  The first scan lets the person in. Any later scan shows who already used it and when, even if two
                  gates scan the same code at the same second.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <Users className="mt-1 size-6 shrink-0 text-marigold" />
              <div>
                <h3 className="text-lg font-semibold">The last seat goes to one person</h3>
                <p className="mt-1 leading-relaxed text-mist">
                  When fifty students tap Register for the final seat, exactly one gets it. The others see a clear
                  sold-out message.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <span className="font-semibold">Gate 2 scan history</span>
            <Badge tone="live" pulse>
              Live
            </Badge>
          </div>
          <ul>
            {gateLog.map((row, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-4 border-b border-line/50 px-5 py-3.5 last:border-0"
              >
                <div>
                  <p className="font-medium">{row.name}</p>
                  <p className="text-sm text-haze">{row.time}</p>
                </div>
                <Badge tone={row.tone}>{row.result}</Badge>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
