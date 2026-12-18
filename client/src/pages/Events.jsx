import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, CalendarX } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import EventCard, { EventCardSkeleton } from '../components/EventCard'
import { Button, EmptyState, ErrorState, Segmented } from '../components/ui'
import { CATEGORIES, categoryColor } from '../lib/categories'

const PAGE_SIZE = 12

export default function Events() {
  // Filters live in the URL, so a filtered list can be shared or bookmarked.
  const [params, setParams] = useSearchParams()
  const when = params.get('when') || 'upcoming'
  const category = params.get('category') || ''
  const q = params.get('q') || ''

  const [search, setSearch] = useState(q)
  const [events, setEvents] = useState([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('loading') // loading | ready | error | more
  const [error, setError] = useState('')

  const updateParam = useCallback(
    (key, value) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value) next.set(key, value)
          else next.delete(key)
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  // Wait until the user stops typing for 350 ms before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== q) updateParam('q', search.trim())
    }, 350)
    return () => clearTimeout(timer)
  }, [search, q, updateParam])

  const load = useCallback(
    async (pageToLoad) => {
      setStatus(pageToLoad === 1 ? 'loading' : 'more')
      try {
        const { data } = await api.get('/events', {
          params: { when, category: category || undefined, q: q || undefined, page: pageToLoad, limit: PAGE_SIZE },
        })
        setEvents((prev) => (pageToLoad === 1 ? data.events : [...prev, ...data.events]))
        setPage(data.page)
        setTotalPages(data.totalPages)
        setTotal(data.total)
        setStatus('ready')
      } catch (err) {
        setError(errorMessage(err))
        setStatus('error')
      }
    },
    [when, category, q],
  )

  useEffect(() => {
    load(1)
  }, [load])

  return (
    <div className="mx-auto max-w-6xl px-5 pt-12">
      <h1 className="text-4xl font-bold sm:text-5xl">Explore events</h1>
      <p className="mt-3 text-mist">Workshops, fests, talks and matches happening around campus.</p>

      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search events</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-haze" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, venue or topic"
            className="field pl-12"
            maxLength={100}
          />
        </label>
        <Segmented
          name="when"
          value={when}
          onChange={(value) => updateParam('when', value === 'upcoming' ? '' : value)}
          options={[
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'past', label: 'Past' },
          ]}
        />
      </div>

      <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1">
        {['', ...CATEGORIES].map((cat) => {
          const active = cat === category
          const color = cat ? categoryColor(cat) : '#FFB020'
          return (
            <button
              key={cat || 'all'}
              onClick={() => updateParam('category', cat)}
              aria-pressed={active}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                active ? 'text-ink' : 'border-line text-mist hover:text-paper'
              }`}
              style={active ? { background: color, borderColor: color } : undefined}
            >
              {cat || 'All'}
            </button>
          )
        })}
      </div>

      <div className="mt-8">
        {status === 'ready' && total > 0 && (
          <p className="mb-4 text-sm text-haze">
            {total} {total === 1 ? 'event' : 'events'}
          </p>
        )}

        {status === 'error' ? (
          <ErrorState message={error} onRetry={() => load(1)} />
        ) : status === 'loading' ? (
          <div className="grid gap-5 md:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <EventCardSkeleton key={i} />
            ))}
          </div>
        ) : events.length === 0 ? (
          <EmptyState icon={CalendarX} title="No events match">
            {q || category
              ? 'Try a different search or category.'
              : 'New events will appear here once they are published.'}
          </EmptyState>
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2">
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
            {page < totalPages && (
              <div className="mt-10 flex justify-center">
                <Button variant="secondary" loading={status === 'more'} onClick={() => load(page + 1)}>
                  Load more events
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
