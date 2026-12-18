import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Compass, LayoutDashboard, LogOut, Menu, Ticket, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { LinkButton, PageLoader } from './ui'

export function Logo({ className = '' }) {
  return (
    <Link to="/" className={`flex items-center gap-2.5 ${className}`} aria-label="EventPass home">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#1E275C" />
        <path
          d="M7 10a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6z"
          fill="#FFB020"
        />
        <path d="M19 9.5v13" stroke="#1E275C" strokeWidth="1.6" strokeDasharray="1.6 1.8" />
      </svg>
      <span className="font-display text-xl font-bold tracking-tight">EventPass</span>
    </Link>
  )
}

function useNavLinks() {
  const { user, isOrganizer } = useAuth()
  const links = [{ to: '/events', label: 'Explore', icon: Compass }]
  if (user && isOrganizer) links.push({ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard })
  if (user && !isOrganizer) links.push({ to: '/tickets', label: 'My tickets', icon: Ticket })
  return links
}

function Navbar() {
  const { user, logout } = useAuth()
  const links = useNavLinks()
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-night/80 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />

        <div className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'text-paper' : 'text-mist hover:text-paper'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {link.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-3 -bottom-[17px] h-0.5 rounded-full bg-marigold"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="text-right leading-tight">
                <p className="text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-haze">{user.role === 'organizer' ? 'Organiser' : 'Attendee'}</p>
              </div>
              <button
                onClick={logout}
                className="grid size-10 place-items-center rounded-xl border border-line text-mist transition-colors hover:text-paper"
                aria-label="Log out"
                title="Log out"
              >
                <LogOut className="size-4" />
              </button>
            </>
          ) : (
            <>
              <LinkButton to="/login" variant="ghost" size="sm">
                Log in
              </LinkButton>
              <LinkButton to="/register" size="sm">
                Sign up
              </LinkButton>
            </>
          )}
        </div>

        <button
          className="grid size-10 place-items-center rounded-xl border border-line md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-line/60 md:hidden"
            onClick={(e) => e.target.closest('a, button') && setOpen(false)}
          >
            <div className="flex flex-col gap-1 px-5 py-4">
              {links.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-3 font-medium ${isActive ? 'bg-night-3 text-paper' : 'text-mist'}`
                  }
                >
                  <Icon className="size-5" /> {label}
                </NavLink>
              ))}
              <div className="mt-3 border-t border-line/60 pt-4">
                {user ? (
                  <button onClick={logout} className="flex items-center gap-3 px-3 py-2 text-mist">
                    <LogOut className="size-5" /> Log out ({user.name})
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <LinkButton to="/login" variant="secondary">
                      Log in
                    </LinkButton>
                    <LinkButton to="/register">Sign up</LinkButton>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-line/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 text-sm text-haze sm:flex-row sm:items-center sm:justify-between">
        <Logo className="opacity-80" />
        <p>Built with MongoDB, Express, React and Node.js.</p>
      </div>
    </footer>
  )
}

export default function Layout() {
  const location = useLocation()
  // The scanner is a full-screen tool, so it hides the footer.
  const fullScreen = location.pathname.endsWith('/scan')

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-marigold focus:px-4 focus:py-2 focus:text-ink"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="flex-1">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>
      {!fullScreen && <Footer />}
    </div>
  )
}

// Wraps routes that need a login (and optionally a role).
export function RequireAuth({ role }) {
  const { user, checking } = useAuth()
  const location = useLocation()

  if (checking) return <PageLoader />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  if (role && user.role !== role) return <Navigate to={role === 'organizer' ? '/tickets' : '/dashboard'} replace />
  return <Outlet />
}

// For /login and /register: logged-in users are sent on.
export function GuestOnly() {
  const { user, checking } = useAuth()
  const location = useLocation()
  if (checking) return <PageLoader />
  if (user) {
    const next = new URLSearchParams(location.search).get('next')
    const fallback = user.role === 'organizer' ? '/dashboard' : '/events'
    // only follow internal paths, never "//evil.com"
    const target = next && next.startsWith('/') && !next.startsWith('//') ? next : fallback
    return <Navigate to={target} replace />
  }
  return <Outlet />
}
