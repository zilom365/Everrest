import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'

export default function NotFoundPage() {
  return (
    <section className="page-shell flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">404 · Page not found</p>
      <h1 className="mt-4 font-display text-5xl text-forest">Let’s find our way back.</h1>
      <p className="mt-4 max-w-md text-base leading-7 text-stone">This page may have moved. The EverRest home page is a good place to start again.</p>
      <Button to="/" className="mt-8">Return home</Button>
      <Link to="/find" className="mt-4 text-sm font-semibold text-forest hover:text-forest-soft">Or find a loved one</Link>
    </section>
  )
}
