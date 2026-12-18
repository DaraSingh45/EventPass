import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import { ArrowLeft, Download, Eye, Pencil, ScanLine, Search, Undo2, UserCheck, Users } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import AnimatedNumber from '../components/AnimatedNumber'
import { Badge, Button, EmptyState, ErrorState, LinkButton, PageLoader, Segmented } from '../components/ui'
import { eventPhase, formatDate, formatTime, formatTimeRange } from '../lib/format'

const POLL_MS = 5000

function CheckInRing({ checkedIn, registered }) {
  const ratio = registered ? checkedIn / registered : 0
  return (
    <div className="relative size-36">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r="52" fill="none" stroke="var(--color-night-3)" strokeWidth="12" />
        <motion.circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke="var(--color-mint)"
          strokeWidth="12"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: ratio }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="font-display text-3xl font-bold">{Math.round(ratio * 100)}%</p>
          <p className="text-xs text-haze">arrived</p>
        </div>
      </div>
    </div>
  )
}

// Check-ins per 15 minutes, so organisers can see when the rush happened.
function ArrivalChart({ attendees }) {
  const buckets = useMemo(() => {
    const times = attendees.filter((a) => a.checkedInAt).map((a) => new Date(a.checkedInAt).getTime())
    if (times.length === 0) return []
    const size = 15 * 60 * 1000
    const first = Math.floor(Math.min(...times) / size) * size
    const last = Math.floor(Math.max(...times) / size) * size
    const count = Math.min((last - first) / size + 1, 24)
    const result = Array.from({ length: count }, (_, i) => ({ start: first + i * size, total: 0 }))
    times.forEach((t) => {
      const index = Math.min(Math.floor((t - first) / size), count - 1)
      result[index].total += 1
    })
    return result
  }, [attendees])

  if (buckets.length === 0) {
    return (
      <p className="grid h-36 place-items-center text-sm text-haze">Arrivals will show here once scanning starts.</p>
    )
  }
  const max = Math.max(...buckets.map((b) => b.total))

  return (
    <div>
      <div className="flex h-32 items-end gap-1.5" role="img" aria-label="Check-ins per 15 minutes">
        {buckets.map((b, i) => (
          <div key={b.start} className="group relative flex h-full flex-1 items-end">
            <motion.div
              className="w-full rounded-t-md bg-marigold/80 group-hover:bg-marigold"
              initial={{ height: 0 }}
              animate={{ height: `${Math.max((b.total / max) * 100, 4)}%` }}
              transition={{ delay: i * 0.03, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            />
            <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 rounded-md bg-paper px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-ink opacity-0 transition-opacity group-hover:opacity-100">
              {b.total} at {formatTime(b.start)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-haze">
        <span>{formatTime(buckets[0].start)}</span>
        <span>{formatTime(buckets[buckets.length - 1].start)}</span>
      </div>
    </div>
  )
}

export default function ManageEvent() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [pending, setPending] = useState(null) // id of the row being changed
  const [exporting, setExporting] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/events/${id}/attendees`)
      setData(res.data)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [id])

  // Refresh every few seconds so the numbers follow the gate in real time.
  useEffect(() => {
    load()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [load])

  const visible = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return data.attendees.filter((a) => {
      if (filter === 'checked-in' && !a.checkedInAt) return false
      if (filter === 'pending' && a.checkedInAt) return false
      return !q || a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q)
    })
  }, [data, query, filter])

  if (error && !data) {
    return (
      <div className="mx-auto max-w-6xl px-5 pt-16">
        <ErrorState message={error} onRetry={load} />
      </div>
    )
  }
  if (!data) return <PageLoader />

  const { event, stats, recentCheckIns } = data
  const phase = eventPhase(event)
  const canScan = phase === 'upcoming' || phase === 'live'

  async function checkInManually(attendee) {
    setPending(attendee.id)
    try {
      await api.post(`/events/${id}/check-in`, { ticketCode: attendee.ticketCode })
      toast.success(`${attendee.name} checked in`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setPending(null)
    }
  }

  async function undo(attendee) {
    setPending(attendee.id)
    try {
      await api.delete(`/events/${id}/check-in/${attendee.id}`)
      toast.success(`Check-in undone for ${attendee.name}`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setPending(null)
    }
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const res = await api.get(`/events/${id}/attendees/export`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `${event.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-attendees.csv`
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 pt-8">
      <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-mist hover:text-paper">
        <ArrowLeft className="size-4" /> Dashboard
      </Link>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 lg:flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {phase === 'live' && (
              <Badge tone="live" pulse>
                Live now
              </Badge>
            )}
            {phase === 'cancelled' && <Badge tone="danger">Cancelled</Badge>}
            {phase === 'ended' && <Badge>Ended</Badge>}
            {phase === 'upcoming' && <Badge tone="warn">Upcoming</Badge>}
          </div>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{event.title}</h1>
          <p className="mt-2 text-mist">
            {formatDate(event.startsAt)}, {formatTimeRange(event.startsAt, event.endsAt)}. {event.venue}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 lg:max-w-md lg:justify-end">
          {canScan && (
            <LinkButton to={`/dashboard/events/${id}/scan`}>
              <ScanLine className="size-4" /> Open gate scanner
            </LinkButton>
          )}
          <Button variant="secondary" onClick={exportCsv} loading={exporting}>
            <Download className="size-4" /> Export CSV
          </Button>
          {phase !== 'ended' && phase !== 'cancelled' && (
            <LinkButton to={`/dashboard/events/${id}/edit`} variant="secondary">
              <Pencil className="size-4" /> Edit
            </LinkButton>
          )}
          <LinkButton to={`/events/${id}`} variant="ghost">
            <Eye className="size-4" /> Public page
          </LinkButton>
        </div>
      </div>

      {/* Live numbers */}
      <div className="mt-10 grid gap-5 lg:grid-cols-[auto_1fr_1fr]">
        <div className="panel flex items-center gap-6 p-6">
          <CheckInRing checkedIn={stats.checkedIn} registered={stats.registered} />
          <dl className="space-y-4">
            <div>
              <dt className="text-sm text-mist">Checked in</dt>
              <dd className="font-display text-3xl font-bold">
                <AnimatedNumber value={stats.checkedIn} />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-mist">Registered</dt>
              <dd className="font-display text-xl font-semibold">
                <AnimatedNumber value={stats.registered} />
                <span className="text-base font-normal text-haze"> / {stats.capacity}</span>
              </dd>
            </div>
          </dl>
        </div>

        <div className="panel p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Arrivals</h2>
            <span className="flex items-center gap-1.5 text-xs text-haze">
              <span className="size-1.5 animate-pulse rounded-full bg-mint" /> Updates every 5 s
            </span>
          </div>
          <ArrivalChart attendees={data.attendees} />
        </div>

        <div className="panel p-6">
          <h2 className="mb-4 font-semibold">Latest at the gate</h2>
          {recentCheckIns.length === 0 ? (
            <p className="text-sm text-haze">No one has checked in yet.</p>
          ) : (
            <ul className="space-y-3">
              <AnimatePresence initial={false}>
                {recentCheckIns.slice(0, 5).map((r) => (
                  <motion.li
                    key={r.id}
                    layout
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <UserCheck className="size-4 shrink-0 text-mint" />
                      <span className="truncate">{r.name}</span>
                    </span>
                    <span className="shrink-0 text-haze">{formatTime(r.checkedInAt)}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>

      {/* Attendee list */}
      <section className="mt-12">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="text-2xl font-semibold">Attendees</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative">
              <span className="sr-only">Search attendees</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-haze" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or email"
                className="field h-10 py-0 pl-10 text-sm sm:w-64"
              />
            </label>
            <Segmented
              name="attendee-filter"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'checked-in', label: 'Arrived' },
                { value: 'pending', label: 'Not yet' },
              ]}
            />
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-line">
          {data.attendees.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={Users} title="No registrations yet">
                Share the event page and registrations will appear here as they come in.
              </EmptyState>
            </div>
          ) : visible.length === 0 ? (
            <p className="p-8 text-center text-mist">No attendees match this search.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-night-2 text-haze">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="hidden px-5 py-3 font-medium md:table-cell">Registered</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((a) => (
                    <tr key={a.id} className="border-t border-line/70 hover:bg-night-2/50">
                      <td className="px-5 py-3.5">
                        <p className="font-medium">{a.name}</p>
                        <p className="text-haze">{a.email}</p>
                      </td>
                      <td className="hidden px-5 py-3.5 text-mist md:table-cell">{formatDate(a.registeredAt)}</td>
                      <td className="px-5 py-3.5">
                        {a.checkedInAt ? (
                          <Badge tone="success">Arrived {formatTime(a.checkedInAt)}</Badge>
                        ) : (
                          <Badge>Not yet</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {a.checkedInAt ? (
                          <Button variant="ghost" size="sm" loading={pending === a.id} onClick={() => undo(a)}>
                            <Undo2 className="size-4" /> Undo
                          </Button>
                        ) : (
                          canScan && (
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={pending === a.id}
                              onClick={() => checkInManually(a)}
                            >
                              Check in
                            </Button>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
