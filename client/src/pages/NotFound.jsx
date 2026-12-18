import { LinkButton } from '../components/ui'

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-5 pt-24 text-center">
      <p className="font-display text-8xl font-extrabold text-marigold">404</p>
      <h1 className="mt-4 text-3xl font-bold">This page isn&rsquo;t on the guest list</h1>
      <p className="mt-3 text-mist">The link may be old, or the page may have moved.</p>
      <LinkButton to="/" className="mt-8">
        Go to the home page
      </LinkButton>
    </div>
  )
}
