import { forwardRef, useId } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { LoaderCircle } from 'lucide-react'

const base =
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 select-none'

const variants = {
  primary: 'bg-marigold text-ink hover:bg-[#ffc04d] shadow-[0_8px_30px_-10px_rgb(255_176_32/0.6)]',
  secondary: 'border border-line bg-night-2 text-paper hover:border-mist/50 hover:bg-night-3',
  ghost: 'text-mist hover:text-paper hover:bg-night-3',
  danger: 'border border-rose/40 bg-rose/10 text-rose hover:bg-rose/20',
  light: 'bg-paper text-ink hover:bg-white',
}

const sizes = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-13 px-7 text-base',
}

export function buttonClass({ variant = 'primary', size = 'md', className = '' } = {}) {
  return `${base} ${variants[variant]} ${sizes[size]} ${className}`
}

export const Button = forwardRef(function Button(
  { variant, size, className, loading, children, disabled, ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.97 }}
      className={buttonClass({ variant, size, className })}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </motion.button>
  )
})

export function LinkButton({ to, variant, size, className, children, ...props }) {
  return (
    <Link to={to} className={buttonClass({ variant, size, className })} {...props}>
      {children}
    </Link>
  )
}

export function Field({ label, error, hint, as = 'input', className = '', children, ...props }) {
  const id = useId()
  const Component = as
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-mist">
        {label}
      </label>
      {children ?? (
        <Component
          id={id}
          className="field"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...props}
        />
      )}
      {error ? (
        <motion.p
          id={`${id}-error`}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-1.5 text-sm text-rose"
        >
          {error}
        </motion.p>
      ) : (
        hint && <p className="mt-1.5 text-sm text-haze">{hint}</p>
      )}
    </div>
  )
}

export function Spinner({ className = 'size-6' }) {
  return <LoaderCircle className={`${className} animate-spin text-marigold`} aria-label="Loading" />
}

export function PageLoader() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <Spinner className="size-8" />
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-night-3/70 ${className}`} />
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
      {Icon && (
        <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-night-3 text-marigold">
          <Icon className="size-6" />
        </div>
      )}
      <h3 className="text-xl font-semibold">{title}</h3>
      {children && <p className="mt-2 max-w-sm text-mist">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-rose/30 bg-rose/5 px-6 py-10 text-center">
      <p className="font-medium text-rose">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

const badgeTones = {
  live: 'bg-mint/15 text-mint',
  success: 'bg-mint/15 text-mint',
  warn: 'bg-marigold/15 text-marigold',
  danger: 'bg-rose/15 text-rose',
  muted: 'bg-night-3 text-mist',
}

export function Badge({ tone = 'muted', pulse, children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeTones[tone]} ${className}`}
    >
      {pulse && (
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-current" />
        </span>
      )}
      {children}
    </span>
  )
}

// A pill toggle whose highlight slides to the chosen option.
export function Segmented({ options, value, onChange, name, className = '' }) {
  return (
    <div role="tablist" className={`inline-flex rounded-xl border border-line bg-night-2 p-1 ${className}`}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`relative rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              active ? 'text-ink' : 'text-mist hover:text-paper'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`segmented-${name}`}
                className="absolute inset-0 rounded-lg bg-marigold"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
