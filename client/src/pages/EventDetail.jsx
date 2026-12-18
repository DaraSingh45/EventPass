import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import confetti from 'canvas-confetti'
import { ArrowLeft, CalendarPlus, Clock, MapPin, ScanLine, Settings2, Ticket, User } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Badge, Button, ErrorState, LinkButton, PageLoader } from '../components/ui'
import SeatMeter from '../components/SeatMeter'
import Countdown from '../components/Countdown'
import { categoryColor } from '../lib/categories'
import { downloadCalendarFile } from '../lib/calendar'
import { eventPhase, formatDate, formatTimeRange } from '../lib/format'

function celebrate(color) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  confetti({ particleCount: 90, spread: 75, origin: { y: 0.7 }, colors: ['#FFB020', color, '#F4F2FF'] })
}

export default function EventDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const res = await api.get(`/events/${id}`)
      setData(res.data)
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load, user])

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 pt-16">
        <ErrorState message={error} onRetry={load} />
      </div>
    )
  }
  if (!data) return <PageLoader />

  const { event, myRegistration, isOrganizer } = data
  const color = categoryColor(event.category)
  const phase = eventPhase(event)
  const soldOut = event.seatsLeft === 0

  async function handleRegister() {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/events/${id}`)}`)
      return
    }
    setBusy(true)
    try {
      const res = await api.post(`/events/${id}/register`)
      celebrate(color)
      toast.success("You're in! Here's your ticket.")
      navigate(`/tickets/${res.data.registration._id}`, { state: { justBooked: true } })
    } catch (err) {
      toast.error(errorMessage(err))
      load() // refresh seats, e.g. if it just sold out
    } finally {
      setBusy(false)
    }
  }

  let action
  if (isOrganizer) {
    action = (
      <div className="grid gap-3">
        <LinkButton to={`/dashboard/events/${event.id}`} size="lg">
          <Settings2 className="size-5" /> Manage event
        </LinkButton>
        {phase !== 'ended' && phase !== 'cancelled' && (
          <LinkButton to={`/dashboard/events/${event.id}/scan`} variant="secondary" size="lg">
            <ScanLine className="size-5" /> Open gate scanner
          </LinkButton>
        )}
      </div>
    )
  } else if (myRegistration) {
    action = (
      <LinkButton to={`/tickets/${myRegistration.id}`} size="lg" className="w-full">
        <Ticket className="size-5" /> View my ticket
      </LinkButton>
    )
  } else if (phase === 'cancelled') {
    action = <p className="text-center font-medium text-rose">This event was cancelled.</p>
  } else if (phase === 'ended') {
    action = <p className="text-center text-mist">This event has ended.</p>
  } else if (soldOut) {
    action = (
      <Button size="lg" className="w-full" disabled>
        Sold out
      </Button>
    )
  } else {
    action = (
      <Button size="lg" className="w-full" loading={busy} onClick={handleRegister}>
        {user ? 'Register for free' : 'Log in to register'}
      </Button>
    )
  }

  return (
    <div className="relative">
      {/* Category glow behind the header */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60"
        style={{ background: `radial-gradient(50rem 22rem at 20% 0%, ${color}38, transparent 70%)` }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-6xl px-5 pt-8">
        <Link to="/events" className="inline-flex items-center gap-2 text-sm text-mist hover:text-paper">
          <ArrowLeft className="size-4" /> All events
        </Link>

        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold" style={{ color }}>
                {event.category}
              </span>
              {phase === 'live' && (
                <Badge tone="live" pulse>
                  Happening now
                </Badge>
              )}
              {phase === 'ended' && <Badge>Ended</Badge>}
              {phase === 'cancelled' && <Badge tone="danger">Cancelled</Badge>}
            </div>
            <h1 className="mt-4 text-4xl leading-[1.05] font-extrabold sm:text-5xl lg:text-6xl">{event.title}</h1>

            <dl className="mt-10 grid gap-6 sm:grid-cols-2">
              {[
                {
                  icon: Clock,
                  label: formatDate(event.startsAt),
                  value: formatTimeRange(event.startsAt, event.endsAt),
                },
                { icon: MapPin, label: 'Venue', value: event.venue },
                { icon: User, label: 'Organised by', value: event.organizer?.name },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex gap-4">
                  <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-night-3">
                    <Icon className="size-5 text-mist" />
                  </div>
                  <div>
                    <dt className="text-sm text-haze">{label}</dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>

            <div className="mt-12 max-w-2xl">
              <h2 className="text-xl font-semibold">About this event</h2>
              <p className="mt-3 text-[17px] leading-relaxed whitespace-pre-line text-mist">{event.description}</p>
            </div>
          </div>

          {/* Booking panel */}
          <motion.aside
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <div className="panel p-6">
              {phase === 'upcoming' && <Countdown to={event.startsAt} />}
              <div className={phase === 'upcoming' ? 'mt-6' : ''}>
                <SeatMeter registered={event.registeredCount} capacity={event.capacity} />
              </div>
              <div className="mt-6">{action}</div>
              {myRegistration && (
                <p className="mt-3 text-center text-sm text-mint">
                  {myRegistration.checkedInAt ? "You've checked in. Enjoy!" : "You're registered for this event."}
                </p>
              )}
            </div>
            {phase !== 'ended' && phase !== 'cancelled' && (
              <button
                onClick={() => downloadCalendarFile(event)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm text-mist transition-colors hover:bg-night-2 hover:text-paper"
              >
                <CalendarPlus className="size-4" /> Add to calendar
              </button>
            )}
          </motion.aside>
        </div>
      </div>
    </div>
  )
}
