import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { toast } from 'sonner'
import { QRCodeCanvas } from 'qrcode.react'
import { ArrowLeft, CalendarPlus, Download, Sun, Ticket as TicketIcon, XCircle } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import Ticket from '../components/Ticket'
import ConfirmDialog from '../components/ConfirmDialog'
import { Badge, Button, EmptyState, ErrorState, LinkButton, PageLoader, Segmented } from '../components/ui'
import { categoryColor } from '../lib/categories'
import { downloadCalendarFile } from '../lib/calendar'
import { dateParts, eventPhase, formatDateTime, formatTime, relativeTime } from '../lib/format'

// ---------- /tickets ----------

function TicketRow({ registration }) {
  const { event } = registration
  const { day, month } = dateParts(event.startsAt)
  const color = categoryColor(event.category)
  const phase = eventPhase(event)

  return (
    <Link
      to={`/tickets/${registration._id}`}
      className="group flex items-center gap-5 rounded-2xl border border-line bg-night-2 p-4 transition-colors hover:border-mist/40"
    >
      <div
        className="flex size-16 shrink-0 flex-col items-center justify-center rounded-xl"
        style={{ background: `${color}22` }}
      >
        <span className="text-xs font-semibold" style={{ color }}>
          {month}
        </span>
        <span className="font-display text-2xl leading-none font-bold">{day}</span>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-semibold">{event.title}</h3>
        <p className="mt-0.5 truncate text-sm text-mist">
          {formatTime(event.startsAt)}, {event.venue}
        </p>
      </div>
      <div className="hidden shrink-0 sm:block">
        {registration.checkedInAt ? (
          <Badge tone="success">Checked in</Badge>
        ) : phase === 'cancelled' ? (
          <Badge tone="danger">Event cancelled</Badge>
        ) : phase === 'live' ? (
          <Badge tone="live" pulse>
            Happening now
          </Badge>
        ) : phase === 'upcoming' ? (
          <Badge tone="warn">{relativeTime(event.startsAt)}</Badge>
        ) : (
          <Badge>Ended</Badge>
        )}
      </div>
    </Link>
  )
}

export function MyTickets() {
  const [tab, setTab] = useState('upcoming')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setError('')
    api
      .get('/tickets')
      .then((res) => setData(res.data))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const list = data?.[tab] ?? []

  return (
    <div className="mx-auto max-w-3xl px-5 pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-bold sm:text-5xl">My tickets</h1>
        <Segmented
          name="tickets"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: `Upcoming${data ? ` (${data.upcoming.length})` : ''}` },
            { value: 'past', label: 'Past' },
          ]}
        />
      </div>

      <div className="mt-8 space-y-3">
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !data ? (
          <PageLoader />
        ) : list.length === 0 ? (
          <EmptyState
            icon={TicketIcon}
            title={tab === 'upcoming' ? 'No upcoming tickets' : 'No past events yet'}
            action={tab === 'upcoming' && <LinkButton to="/events">Find an event</LinkButton>}
          >
            {tab === 'upcoming' ? 'When you register for an event, your QR ticket shows up here.' : null}
          </EmptyState>
        ) : (
          list.map((registration, i) => (
            <motion.div
              key={registration._id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <TicketRow registration={registration} />
            </motion.div>
          ))
        )}
      </div>
    </div>
  )
}

// ---------- /tickets/:id ----------

export function TicketPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const justBooked = Boolean(location.state?.justBooked)
  const qrCanvas = useRef(null)
  const [registration, setRegistration] = useState(null)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const load = useCallback(() => {
    setError('')
    api
      .get(`/tickets/${id}`)
      .then((res) => setRegistration(res.data.registration))
      .catch((err) => setError(errorMessage(err)))
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 pt-16">
        <ErrorState message={error} onRetry={load} />
      </div>
    )
  }
  if (!registration) return <PageLoader />

  const { event } = registration
  const phase = eventPhase(event)
  const canCancel = !registration.checkedInAt && phase === 'upcoming'

  let stamp = null
  if (registration.checkedInAt) stamp = { label: 'USED', tone: 'rose' }
  else if (phase === 'cancelled') stamp = { label: 'CANCELLED', tone: 'rose' }

  function downloadQr() {
    const canvas = qrCanvas.current
    if (!canvas) return
    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = `eventpass-ticket-${registration.ticketCode}.png`
    link.click()
  }

  async function cancel() {
    setCancelling(true)
    try {
      await api.delete(`/events/${event._id}/register`)
      toast.success('Registration cancelled. Your seat has been released.')
      navigate('/tickets', { replace: true })
    } catch (err) {
      toast.error(errorMessage(err))
      setCancelling(false)
      setConfirming(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 pt-8">
      <Link to="/tickets" className="inline-flex items-center gap-2 text-sm text-mist hover:text-paper">
        <ArrowLeft className="size-4" /> My tickets
      </Link>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{justBooked ? "You're in!" : 'Your ticket'}</h1>
        {registration.checkedInAt ? (
          <Badge tone="success">Checked in {formatDateTime(registration.checkedInAt)}</Badge>
        ) : phase === 'live' ? (
          <Badge tone="live" pulse>
            Happening now
          </Badge>
        ) : null}
      </div>

      {/* A freshly booked ticket "prints" out of a slot. */}
      <div className="relative mt-8">
        {justBooked && !reduceMotion && (
          <div className="absolute inset-x-6 -top-2 z-10 h-3 rounded-full bg-night-3 shadow-[0_6px_12px_rgb(0_0_0/0.5)]" />
        )}
        <div className={justBooked && !reduceMotion ? 'overflow-hidden pt-1' : ''}>
          <motion.div
            initial={justBooked && !reduceMotion ? { y: '-100%' } : false}
            animate={{ y: 0 }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          >
            <Ticket event={event} holder={registration.user?.name} ticketCode={registration.ticketCode} stamp={stamp} />
          </motion.div>
        </div>
      </div>

      {!stamp && (
        <p className="mt-6 flex items-center gap-2 text-sm text-mist">
          <Sun className="size-4 text-marigold" /> Turn your screen brightness up when you show this at the gate.
        </p>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <Button variant="secondary" onClick={downloadQr}>
          <Download className="size-4" /> Save QR code
        </Button>
        {phase !== 'ended' && phase !== 'cancelled' && (
          <Button variant="secondary" onClick={() => downloadCalendarFile(event)}>
            <CalendarPlus className="size-4" /> Add to calendar
          </Button>
        )}
        <LinkButton to={`/events/${event._id}`} variant="ghost">
          Event details
        </LinkButton>
        {canCancel && (
          <Button variant="ghost" className="text-rose hover:text-rose sm:ml-auto" onClick={() => setConfirming(true)}>
            <XCircle className="size-4" /> Cancel registration
          </Button>
        )}
      </div>

      {/* Hidden high-resolution QR used for "Save QR code" */}
      <div className="hidden">
        <QRCodeCanvas ref={qrCanvas} value={registration.ticketCode} size={720} marginSize={4} level="M" />
      </div>

      <ConfirmDialog
        open={confirming}
        title="Cancel your registration?"
        confirmLabel="Cancel registration"
        cancelLabel="Keep my ticket"
        loading={cancelling}
        onConfirm={cancel}
        onClose={() => setConfirming(false)}
      >
        Your seat will go to someone else and this QR code will stop working. You can register again later if seats are
        still available.
      </ConfirmDialog>
    </div>
  )
}
