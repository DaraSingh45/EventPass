import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'
import { ArrowLeft, Ban, Camera, CameraOff, CircleCheck, CircleX, TriangleAlert, Volume2, VolumeX } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import AnimatedNumber from '../components/AnimatedNumber'
import { Button, ErrorState, PageLoader } from '../components/ui'
import { playScanFeedback } from '../lib/feedback'
import { formatTime } from '../lib/format'

const READER_ID = 'qr-reader'
const RESULT_MS = 2600 // how long a result stays on screen before the next scan
const SAME_CODE_COOLDOWN_MS = 4000

const tones = {
  ok: { bg: 'bg-mint', text: 'text-ink', icon: CircleCheck },
  warn: { bg: 'bg-marigold', text: 'text-ink', icon: TriangleAlert },
  bad: { bg: 'bg-rose', text: 'text-white', icon: CircleX },
}

// Turns the API's answer into what the volunteer at the gate needs to see.
function describe(response, error) {
  if (response) {
    return { tone: 'ok', title: 'Entry allowed', name: response.attendee.name, detail: response.attendee.email }
  }
  const body = error?.response?.data || {}
  const name = body.attendee?.name
  switch (body.reason) {
    case 'ALREADY_CHECKED_IN':
      return {
        tone: 'bad',
        title: 'Already used',
        name,
        detail: `Checked in at ${formatTime(body.checkedInAt)}${body.checkedInBy ? ` by ${body.checkedInBy}` : ''}`,
      }
    case 'WRONG_EVENT':
      return { tone: 'warn', title: 'Wrong event', detail: 'This ticket is for a different event.' }
    case 'CANCELLED':
      return { tone: 'bad', title: 'Ticket cancelled', name, detail: 'This registration was cancelled.' }
    case 'INVALID':
      return { tone: 'bad', title: 'Not a valid ticket', detail: "This code isn't an EventPass ticket." }
    default:
      return { tone: 'bad', title: 'Could not check in', detail: errorMessage(error) }
  }
}

export default function Scanner() {
  const { id } = useParams()
  const scannerRef = useRef(null)
  const busyRef = useRef(false)
  const lastCodeRef = useRef({ code: '', at: 0 })
  const [event, setEvent] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [stats, setStats] = useState({ checkedIn: 0, registered: 0 })
  const [camera, setCamera] = useState('off') // off | starting | on | error
  const [cameraError, setCameraError] = useState('')
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [manualCode, setManualCode] = useState('')
  const [soundOn, setSoundOn] = useState(true)

  useEffect(() => {
    api
      .get(`/events/${id}`)
      .then(({ data }) => {
        if (!data.isOrganizer) throw new Error('Only the organiser of this event can scan tickets.')
        setEvent(data.event)
        setStats({ checkedIn: data.event.checkedInCount, registered: data.event.registeredCount })
      })
      .catch((err) => setLoadError(err.response ? errorMessage(err) : err.message))
  }, [id])

  const handleCode = useCallback(
    async (rawCode) => {
      const code = rawCode.trim()
      if (!code || busyRef.current) return
      busyRef.current = true

      let view
      try {
        const { data } = await api.post(`/events/${id}/check-in`, { ticketCode: code })
        view = describe(data)
        setStats(data.stats)
      } catch (err) {
        view = describe(null, err)
      }

      playScanFeedback(view.tone === 'ok', soundOn)
      setResult(view)
      setHistory((h) => [{ ...view, at: new Date(), key: `${Date.now()}` }, ...h].slice(0, 12))

      setTimeout(() => {
        setResult(null)
        busyRef.current = false
      }, RESULT_MS)
    },
    [id, soundOn],
  )

  const onDecode = useCallback(
    (text) => {
      // A phone keeps seeing the same QR for a moment; ignore repeats.
      const now = Date.now()
      if (text === lastCodeRef.current.code && now - lastCodeRef.current.at < SAME_CODE_COOLDOWN_MS) return
      lastCodeRef.current = { code: text, at: now }
      handleCode(text)
    },
    [handleCode],
  )

  // Keep the latest decoder in a ref so the running camera always calls it.
  const decodeRef = useRef(onDecode)
  useEffect(() => {
    decodeRef.current = onDecode
  }, [onDecode])

  async function startCamera() {
    setCameraError('')
    setCamera('starting')
    try {
      const scanner = new Html5Qrcode(READER_ID, {
        verbose: false,
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      })
      scannerRef.current = scanner
      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 12,
          qrbox: (w, h) => {
            const size = Math.floor(Math.min(w, h) * 0.7)
            return { width: size, height: size }
          },
        },
        (text) => decodeRef.current(text),
        () => {}, // "no QR in this frame" happens many times a second; ignore it
      )
      setCamera('on')
    } catch (err) {
      setCamera('error')
      const message = String(err?.message || err)
      setCameraError(
        /permission|NotAllowed/i.test(message)
          ? 'Camera access was blocked. Allow it in your browser settings, or type the code below.'
          : "Couldn't start the camera. Type the ticket code below instead.",
      )
    }
  }

  async function stopCamera() {
    const scanner = scannerRef.current
    scannerRef.current = null
    if (scanner?.isScanning) {
      await scanner.stop().catch(() => {})
      scanner.clear()
    }
    setCamera('off')
  }

  // Release the camera when leaving the page.
  useEffect(
    () => () => {
      const scanner = scannerRef.current
      if (scanner?.isScanning)
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => {})
    },
    [],
  )

  function submitManual(e) {
    e.preventDefault()
    if (!manualCode.trim()) return
    handleCode(manualCode)
    setManualCode('')
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-3xl px-5 pt-16">
        <ErrorState message={loadError} />
      </div>
    )
  }
  if (!event) return <PageLoader />

  const tone = result ? tones[result.tone] : null
  const insecure = !window.isSecureContext

  return (
    <div className="mx-auto max-w-6xl px-5 pt-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to={`/dashboard/events/${id}`}
          className="inline-flex items-center gap-2 text-sm text-mist hover:text-paper"
        >
          <ArrowLeft className="size-4" /> {event.title}
        </Link>
        <button
          onClick={() => setSoundOn((v) => !v)}
          className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-mist hover:bg-night-2 hover:text-paper"
          aria-pressed={soundOn}
        >
          {soundOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          Sound {soundOn ? 'on' : 'off'}
        </button>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,520px)_1fr]">
        {/* Camera */}
        <div>
          <div className="relative aspect-square overflow-hidden rounded-3xl border border-line bg-black">
            <div id={READER_ID} className="size-full [&_video]:!size-full [&_video]:object-cover" />

            {camera !== 'on' && (
              <div className="absolute inset-0 grid place-items-center p-8 text-center">
                <div>
                  <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-night-3">
                    {camera === 'error' ? (
                      <CameraOff className="size-7 text-rose" />
                    ) : (
                      <Camera className="size-7 text-marigold" />
                    )}
                  </div>
                  <p className="mt-4 text-mist">
                    {camera === 'error' ? cameraError : 'Point the camera at a ticket’s QR code.'}
                  </p>
                  {camera !== 'error' && (
                    <Button className="mt-5" onClick={startCamera} loading={camera === 'starting'}>
                      Start camera
                    </Button>
                  )}
                  {insecure && (
                    <p className="mt-4 text-sm text-haze">
                      Browsers only allow the camera on https:// or localhost. On a phone, open the deployed site.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Viewfinder: corner brackets and a sweeping line */}
            {camera === 'on' && !result && (
              <div className="pointer-events-none absolute inset-[15%]">
                {[
                  'top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl',
                  'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl',
                  'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl',
                  'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl',
                ].map((c) => (
                  <span key={c} className={`absolute size-10 border-marigold ${c}`} />
                ))}
                <motion.span
                  className="absolute inset-x-3 h-0.5 bg-marigold shadow-[0_0_16px_3px_rgb(255_176_32/0.6)]"
                  animate={{ top: ['6%', '94%', '6%'] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                />
              </div>
            )}

            {/* Result */}
            <AnimatePresence>
              {result && (
                <motion.div
                  key={result.title + (result.name || '')}
                  initial={{ clipPath: 'circle(0% at 50% 50%)' }}
                  animate={{ clipPath: 'circle(75% at 50% 50%)' }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className={`absolute inset-0 grid place-items-center p-8 text-center ${tone.bg} ${tone.text}`}
                  role="status"
                  aria-live="assertive"
                >
                  <div>
                    <motion.div
                      initial={{ scale: 0.4, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 15, delay: 0.1 }}
                    >
                      <tone.icon className="mx-auto size-20" strokeWidth={2.2} />
                    </motion.div>
                    <p className="mt-4 font-display text-4xl font-extrabold">{result.title}</p>
                    {result.name && <p className="mt-2 text-2xl font-semibold">{result.name}</p>}
                    {result.detail && <p className="mt-1 opacity-80">{result.detail}</p>}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {camera === 'on' && (
            <Button variant="ghost" size="sm" className="mt-3" onClick={stopCamera}>
              <CameraOff className="size-4" /> Stop camera
            </Button>
          )}
        </div>

        {/* Side panel */}
        <div className="space-y-6">
          <div className="panel p-6">
            <p className="text-sm text-mist">Checked in</p>
            <p className="mt-1 font-display text-6xl font-extrabold">
              <AnimatedNumber value={stats.checkedIn} />
              <span className="text-2xl font-semibold text-haze"> / {stats.registered}</span>
            </p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-night-3">
              <motion.div
                className="h-full rounded-full bg-mint"
                animate={{ width: `${stats.registered ? (stats.checkedIn / stats.registered) * 100 : 0}%` }}
                transition={{ duration: 0.6 }}
              />
            </div>
          </div>

          <form onSubmit={submitManual} className="panel p-6">
            <label htmlFor="manual-code" className="font-semibold">
              Type a ticket code
            </label>
            <p className="mt-1 text-sm text-mist">For cracked screens, low light or no camera.</p>
            <div className="mt-4 flex gap-2">
              <input
                id="manual-code"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="EP-3F9A21C0…"
                autoComplete="off"
                spellCheck={false}
                className="field font-mono text-sm uppercase"
              />
              <Button type="submit" variant="secondary">
                Check
              </Button>
            </div>
          </form>

          <div className="panel p-6">
            <h2 className="font-semibold">This session</h2>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-haze">Scans from this device will be listed here.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                <AnimatePresence initial={false}>
                  {history.map((h) => {
                    const Icon = h.tone === 'ok' ? CircleCheck : h.tone === 'warn' ? TriangleAlert : Ban
                    return (
                      <motion.li
                        key={h.key}
                        layout
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Icon
                            className={`size-4 shrink-0 ${
                              h.tone === 'ok' ? 'text-mint' : h.tone === 'warn' ? 'text-marigold' : 'text-rose'
                            }`}
                          />
                          <span className="truncate">
                            {h.name ? `${h.name}: ` : ''}
                            {h.title}
                          </span>
                        </span>
                        <span className="shrink-0 text-haze">{formatTime(h.at)}</span>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
