import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft } from 'lucide-react'
import api, { errorMessage, fieldErrors } from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import { Button, ErrorState, Field, PageLoader } from '../components/ui'
import { CATEGORIES, categoryColor } from '../lib/categories'
import { toLocalInput } from '../lib/format'

const empty = { title: '', description: '', category: 'Tech', venue: '', startsAt: '', endsAt: '', capacity: '100' }

// Mirrors the server's rules so people see problems before submitting.
// The server still checks everything again.
function validate(form, isEdit) {
  const errors = {}
  if (form.title.trim().length < 3) errors.title = 'Give the event a title of at least 3 characters'
  if (form.description.trim().length < 10) errors.description = 'Describe the event in at least 10 characters'
  if (form.venue.trim().length < 2) errors.venue = 'Where is it happening?'
  if (!form.startsAt) errors.startsAt = 'Choose a start time'
  else if (!isEdit && new Date(form.startsAt) <= new Date()) errors.startsAt = 'The start time must be in the future'
  if (!form.endsAt) errors.endsAt = 'Choose an end time'
  else if (form.startsAt && new Date(form.endsAt) <= new Date(form.startsAt))
    errors.endsAt = 'The end time must be after the start time'
  const capacity = Number(form.capacity)
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000)
    errors.capacity = 'Enter a whole number of seats from 1 to 100,000'
  return errors
}

export default function EventForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const [form, setForm] = useState(empty)
  const [original, setOriginal] = useState(null)
  const [errors, setErrors] = useState({})
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    if (!isEdit) return
    api
      .get(`/events/${id}`)
      .then(({ data }) => {
        const e = data.event
        setOriginal(e)
        setForm({
          title: e.title,
          description: e.description,
          category: e.category,
          venue: e.venue,
          startsAt: toLocalInput(e.startsAt),
          endsAt: toLocalInput(e.endsAt),
          capacity: String(e.capacity),
        })
      })
      .catch((err) => setLoadError(errorMessage(err)))
  }, [id, isEdit])

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    const found = validate(form, isEdit)
    setErrors(found)
    if (Object.keys(found).length) {
      toast.error(Object.values(found)[0])
      return
    }

    const payload = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      venue: form.venue.trim(),
      capacity: Number(form.capacity),
      // datetime-local is local time; send an exact moment to the server
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: new Date(form.endsAt).toISOString(),
    }
    // When editing, only send times that actually changed (the inputs drop seconds,
    // so re-sending an unchanged time could look like a change to the server).
    if (isEdit) {
      if (form.startsAt === toLocalInput(original.startsAt)) delete payload.startsAt
      if (form.endsAt === toLocalInput(original.endsAt)) delete payload.endsAt
    }

    setBusy(true)
    try {
      const { data } = isEdit ? await api.patch(`/events/${id}`, payload) : await api.post('/events', payload)
      toast.success(isEdit ? 'Changes saved' : 'Event published')
      navigate(`/dashboard/events/${data.event.id}`)
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function cancelEvent() {
    setCancelling(true)
    try {
      await api.post(`/events/${id}/cancel`)
      toast.success('Event cancelled. Attendees will see it on their tickets.')
      navigate(`/dashboard/events/${id}`)
    } catch (err) {
      toast.error(errorMessage(err))
      setCancelling(false)
      setConfirmCancel(false)
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl px-5 pt-16">
        <ErrorState message={loadError} />
      </div>
    )
  }
  if (isEdit && !original) return <PageLoader />

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8">
      <Link
        to={isEdit ? `/dashboard/events/${id}` : '/dashboard'}
        className="inline-flex items-center gap-2 text-sm text-mist hover:text-paper"
      >
        <ArrowLeft className="size-4" /> {isEdit ? 'Back to event' : 'Dashboard'}
      </Link>
      <h1 className="mt-6 text-4xl font-bold">{isEdit ? 'Edit event' : 'Create an event'}</h1>
      <p className="mt-2 text-mist">
        {isEdit ? 'Attendees see changes straight away.' : 'Students can register as soon as you publish.'}
      </p>

      <form onSubmit={submit} noValidate className="mt-10 space-y-6">
        <Field
          label="Title"
          value={form.title}
          onChange={update('title')}
          error={errors.title}
          maxLength={100}
          placeholder="e.g. HackNight 2026"
        />

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-mist">Category</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = form.category === cat
              const color = categoryColor(cat)
              return (
                <label
                  key={cat}
                  className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-marigold ${
                    active ? 'text-ink' : 'border-line text-mist hover:text-paper'
                  }`}
                  style={active ? { background: color, borderColor: color } : undefined}
                >
                  <input
                    type="radio"
                    name="category"
                    value={cat}
                    checked={active}
                    onChange={update('category')}
                    className="sr-only"
                  />
                  {cat}
                </label>
              )
            })}
          </div>
        </fieldset>

        <Field
          label="Description"
          as="textarea"
          rows={5}
          value={form.description}
          onChange={update('description')}
          error={errors.description}
          maxLength={2000}
          hint={`${form.description.length} / 2000 characters`}
          placeholder="What will happen, who it's for and what to bring"
        />

        <Field
          label="Venue"
          value={form.venue}
          onChange={update('venue')}
          error={errors.venue}
          maxLength={120}
          placeholder="e.g. Main Auditorium, Block A"
        />

        <div className="grid gap-6 sm:grid-cols-2">
          <Field
            label="Starts"
            type="datetime-local"
            value={form.startsAt}
            onChange={update('startsAt')}
            error={errors.startsAt}
          />
          <Field
            label="Ends"
            type="datetime-local"
            value={form.endsAt}
            onChange={update('endsAt')}
            error={errors.endsAt}
          />
        </div>

        <Field
          label="Seats available"
          type="number"
          inputMode="numeric"
          min={isEdit ? original.registeredCount || 1 : 1}
          max={100000}
          value={form.capacity}
          onChange={update('capacity')}
          error={errors.capacity}
          hint={
            isEdit && original.registeredCount
              ? `${original.registeredCount} people have already registered, so it can't go lower than that.`
              : undefined
          }
          className="sm:w-1/2"
        />

        <div className="flex flex-wrap gap-3 border-t border-line pt-6">
          <Button type="submit" size="lg" loading={busy}>
            {isEdit ? 'Save changes' : 'Publish event'}
          </Button>
          <Button type="button" variant="ghost" size="lg" onClick={() => navigate(-1)}>
            Discard
          </Button>
        </div>
      </form>

      {isEdit && original.status !== 'cancelled' && (
        <section className="mt-14 rounded-2xl border border-rose/30 p-6">
          <h2 className="text-lg font-semibold">Cancel this event</h2>
          <p className="mt-1 text-sm text-mist">
            Registration closes and every ticket shows the event as cancelled. This can&rsquo;t be undone.
          </p>
          <Button variant="danger" className="mt-4" onClick={() => setConfirmCancel(true)}>
            Cancel event
          </Button>
        </section>
      )}

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this event?"
        confirmLabel="Cancel event"
        cancelLabel="Keep event"
        loading={cancelling}
        onConfirm={cancelEvent}
        onClose={() => setConfirmCancel(false)}
      >
        {original?.registeredCount || 0} registered attendees will see it as cancelled, and their tickets will stop
        working at the gate.
      </ConfirmDialog>
    </div>
  )
}
