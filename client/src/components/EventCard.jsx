import { Link } from 'react-router-dom'
import { MapPin, Clock } from 'lucide-react'
import { categoryColor } from '../lib/categories'
import { dateParts, eventPhase, formatTime } from '../lib/format'
import SeatMeter from './SeatMeter'
import { Badge } from './ui'

// An event shown as a ticket stub: the date sits on the tear-off stub,
// the details on the main part.
export default function EventCard({ event }) {
  const { day, month, weekday } = dateParts(event.startsAt)
  const color = categoryColor(event.category)
  const phase = eventPhase(event)

  return (
    <Link
      to={`/events/${event.id}`}
      className="group relative flex overflow-hidden rounded-2xl border border-line bg-night-2 transition-colors hover:border-(--cat)/60"
      style={{ '--cat': color }}
    >
      {/* Stub */}
      <div
        className="relative flex w-24 shrink-0 flex-col items-center justify-center py-5 sm:w-28"
        style={{ background: `linear-gradient(160deg, ${color}33, ${color}0d)` }}
      >
        <span className="text-sm font-semibold" style={{ color }}>
          {month}
        </span>
        <span className="font-display text-5xl leading-none font-bold">{day}</span>
        <span className="mt-1 text-sm text-mist">{weekday}</span>
        {/* notches where the stub tears off */}
        <span className="absolute -top-2.5 -right-2.5 size-5 rounded-full border border-line bg-night" />
        <span className="absolute -right-2.5 -bottom-2.5 size-5 rounded-full border border-line bg-night" />
      </div>
      <div className="perforation-y my-4 text-line" aria-hidden />

      {/* Details */}
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold" style={{ color }}>
            {event.category}
          </span>
          {phase === 'live' && (
            <Badge tone="live" pulse>
              Happening now
            </Badge>
          )}
          {phase === 'ended' && <Badge>Ended</Badge>}
        </div>
        <h3 className="line-clamp-2 text-lg leading-snug font-semibold transition-colors group-hover:text-white">
          {event.title}
        </h3>
        <div className="flex flex-col gap-1 text-sm text-mist">
          <span className="flex items-center gap-2">
            <Clock className="size-4 shrink-0 text-haze" aria-hidden />
            {formatTime(event.startsAt)}
          </span>
          <span className="flex items-center gap-2 truncate">
            <MapPin className="size-4 shrink-0 text-haze" aria-hidden />
            <span className="truncate">{event.venue}</span>
          </span>
        </div>
        <div className="mt-auto pt-1">
          <SeatMeter registered={event.registeredCount} capacity={event.capacity} compact />
        </div>
      </div>
    </Link>
  )
}

export function EventCardSkeleton() {
  return (
    <div className="flex h-52 overflow-hidden rounded-2xl border border-line bg-night-2">
      <div className="w-24 animate-pulse bg-night-3/60 sm:w-28" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="h-3 w-16 animate-pulse rounded bg-night-3" />
        <div className="h-5 w-3/4 animate-pulse rounded bg-night-3" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-night-3" />
        <div className="mt-auto h-2 w-full animate-pulse rounded bg-night-3" />
      </div>
    </div>
  )
}
