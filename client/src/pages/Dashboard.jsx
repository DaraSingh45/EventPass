import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { CalendarPlus, ScanLine } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import AnimatedNumber from '../components/AnimatedNumber'
import SeatMeter from '../components/SeatMeter'
import { Badge, EmptyState, ErrorState, LinkButton, PageLoader } from '../components/ui'
import { categoryColor } from '../lib/categories'
import { dateParts, eventPhase, formatTime } from '../lib/format'

const phaseBadge = {
  live: (
    <Badge tone="live" pulse>
      Live now
    </Badge>
  ),
  upcoming: <Badge tone="warn">Upcoming</Badge>,
  ended: <Badge>Ended</Badge>,
  cancelled: <Badge tone="danger">Cancelled</Badge>,
}

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setError('')
    api
      .get('/events/mine')
      .then((res) => setData(res.data))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-5 pt-16">
        <ErrorState message={error} onRetry={load} />
      </div>
    )
  }
  if (!data) return <PageLoader />

  const { events, stats } = data
  const checkInRate = stats.registrations ? Math.round((stats.checkIns / stats.registrations) * 100) : 0
  const tiles = [
    { label: 'Events created', value: stats.totalEvents },
    { label: 'Upcoming or live', value: stats.upcoming },
    { label: 'Tickets issued', value: stats.registrations },
    { label: `Checked in (${checkInRate}%)`, value: stats.checkIns },
  ]

  return (
    <div className="mx-auto max-w-6xl px-5 pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-mist">Organiser dashboard</p>
          <h1 className="mt-1 text-4xl font-bold sm:text-5xl">{user.name}</h1>
        </div>
        <LinkButton to="/dashboard/new">
          <CalendarPlus className="size-4" /> Create event
        </LinkButton>
      </div>

      <dl className="mt-10 grid grid-cols-2 overflow-hidden rounded-2xl border border-line lg:grid-cols-4">
        {tiles.map((tile, i) => (
          <div
            key={tile.label}
            className={`bg-night-2/60 p-5 sm:p-6 ${i % 2 === 0 ? 'border-r' : ''} ${i < 2 ? 'border-b lg:border-b-0' : ''} ${
              i === 1 ? 'lg:border-r' : ''
            } border-line`}
          >
            <dt className="text-sm text-mist">{tile.label}</dt>
            <dd className="mt-2 font-display text-4xl font-bold">
              <AnimatedNumber value={tile.value} />
            </dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-14 text-2xl font-semibold">Your events</h2>
      <div className="mt-5 space-y-3">
        {events.length === 0 ? (
          <EmptyState
            icon={CalendarPlus}
            title="No events yet"
            action={<LinkButton to="/dashboard/new">Create your first event</LinkButton>}
          >
            Publish an event and students can start registering straight away.
          </EmptyState>
        ) : (
          events.map((event, i) => {
            const phase = eventPhase(event)
            const { day, month } = dateParts(event.startsAt)
            const color = categoryColor(event.category)
            return (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.04, 0.3) }}
                className="flex flex-col gap-4 rounded-2xl border border-line bg-night-2 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5"
              >
                <Link to={`/dashboard/events/${event.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                  <div
                    className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl"
                    style={{ background: `${color}22` }}
                  >
                    <span className="text-[11px] font-semibold" style={{ color }}>
                      {month}
                    </span>
                    <span className="font-display text-xl leading-none font-bold">{day}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">{phaseBadge[phase]}</div>
                    <h3 className="mt-1.5 truncate font-semibold hover:underline">{event.title}</h3>
                    <p className="truncate text-sm text-mist">
                      {formatTime(event.startsAt)}, {event.venue}
                    </p>
                  </div>
                </Link>
                <div className="w-full sm:w-56">
                  <SeatMeter registered={event.registeredCount} capacity={event.capacity} compact />
                  <p className="mt-1.5 text-xs text-haze">
                    {event.checkedInCount} of {event.registeredCount} checked in
                  </p>
                </div>
                <div className="flex gap-2">
                  <LinkButton to={`/dashboard/events/${event.id}`} variant="secondary" size="sm" className="flex-1">
                    Manage
                  </LinkButton>
                  {(phase === 'upcoming' || phase === 'live') && (
                    <LinkButton to={`/dashboard/events/${event.id}/scan`} size="sm" className="flex-1">
                      <ScanLine className="size-4" /> Scan
                    </LinkButton>
                  )}
                </div>
              </motion.div>
            )
          })
        )}
      </div>
    </div>
  )
}
