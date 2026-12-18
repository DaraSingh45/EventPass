import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { Eye, EyeOff, PartyPopper, Megaphone } from 'lucide-react'
import { errorMessage, fieldErrors } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Button, Field } from '../components/ui'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto grid max-w-md px-5 pt-14 sm:pt-20">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-4xl font-bold">{title}</h1>
        <p className="mt-2 text-mist">{subtitle}</p>
        <div className="mt-8">{children}</div>
        <p className="mt-8 text-center text-sm text-mist">{footer}</p>
      </motion.div>
    </div>
  )
}

function PasswordField({ error, ...props }) {
  const [visible, setVisible] = useState(false)
  return (
    <Field label="Password" error={error}>
      <div className="relative">
        <input
          {...props}
          type={visible ? 'text' : 'password'}
          className="field pr-12"
          aria-invalid={Boolean(error)}
          aria-label="Password"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute top-1/2 right-3 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-haze hover:text-paper"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </Field>
  )
}

export function Login() {
  const { login } = useAuth()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e, credentials = form) {
    e?.preventDefault()
    const next = {}
    if (!EMAIL_PATTERN.test(credentials.email)) next.email = 'Enter a valid email address'
    if (!credentials.password) next.password = 'Enter your password'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      const user = await login(credentials.email, credentials.password)
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`)
      // <GuestOnly> sends the user on to ?next= or their home page
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function tryDemo(role) {
    const credentials = { email: `${role}@eventpass.demo`, password: 'demo1234' }
    setForm(credentials)
    submit(null, credentials)
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to see your tickets or manage your events."
      footer={
        <>
          New here?{' '}
          <Link
            to={`/register${params.get('next') ? `?next=${encodeURIComponent(params.get('next'))}` : ''}`}
            className="font-semibold text-marigold hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update('email')}
          error={errors.email}
          placeholder="you@college.edu"
        />
        <PasswordField
          autoComplete="current-password"
          value={form.password}
          onChange={update('password')}
          error={errors.password}
        />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Log in
        </Button>
      </form>

      <div className="mt-8 rounded-2xl border border-dashed border-line p-4">
        <p className="text-sm text-mist">Trying it out? Use a demo account (after running the seed script).</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Button variant="secondary" size="sm" onClick={() => tryDemo('student')} disabled={busy}>
            Demo student
          </Button>
          <Button variant="secondary" size="sm" onClick={() => tryDemo('organizer')} disabled={busy}>
            Demo organiser
          </Button>
        </div>
      </div>
    </AuthShell>
  )
}

const roles = [
  { value: 'attendee', title: 'I want to attend', body: 'Register for events and get QR tickets', icon: PartyPopper },
  {
    value: 'organizer',
    title: 'I organise events',
    body: 'Publish events and scan tickets at the gate',
    icon: Megaphone,
  },
]

export function Register() {
  const { register } = useAuth()
  const [params] = useSearchParams()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: params.get('role') === 'organizer' ? 'organizer' : 'attendee',
  })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    const next = {}
    if (!form.name.trim()) next.name = 'Enter your name'
    if (!EMAIL_PATTERN.test(form.email)) next.email = 'Enter a valid email address'
    if (form.password.length < 8) next.password = 'Use at least 8 characters'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      const user = await register(form)
      toast.success(`Account created. Welcome, ${user.name.split(' ')[0]}!`)
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to={`/login${params.get('next') ? `?next=${encodeURIComponent(params.get('next'))}` : ''}`}
            className="font-semibold text-marigold hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-mist">How will you use EventPass?</legend>
          <div className="grid grid-cols-2 gap-3">
            {roles.map(({ value, title, body, icon: Icon }) => {
              const active = form.role === value
              return (
                <label
                  key={value}
                  className={`relative cursor-pointer rounded-2xl border p-4 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-marigold ${
                    active ? 'border-marigold bg-marigold/10' : 'border-line bg-night-2 hover:border-mist/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={value}
                    checked={active}
                    onChange={update('role')}
                    className="sr-only"
                  />
                  <Icon className={`size-5 ${active ? 'text-marigold' : 'text-haze'}`} />
                  <span className="mt-3 block font-semibold">{title}</span>
                  <span className="mt-1 block text-sm leading-snug text-mist">{body}</span>
                </label>
              )
            })}
          </div>
        </fieldset>
        <Field
          label={form.role === 'organizer' ? 'Your name or club name' : 'Full name'}
          autoComplete="name"
          value={form.name}
          onChange={update('name')}
          error={errors.name}
          maxLength={60}
        />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update('email')}
          error={errors.email}
          placeholder="you@college.edu"
        />
        <PasswordField
          autoComplete="new-password"
          value={form.password}
          onChange={update('password')}
          error={errors.password}
          maxLength={72}
        />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Create account
        </Button>
      </form>
    </AuthShell>
  )
}
