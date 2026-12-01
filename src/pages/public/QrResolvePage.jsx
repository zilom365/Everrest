import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, LoaderCircle, QrCode } from 'lucide-react'
import { resolveMemorialQrToken } from '../../services/qrCodeService.js'

export default function QrResolvePage() {
  const { token } = useParams()
  const navigate = useNavigate()
  const started = useRef(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (started.current) return
    started.current = true
    let active = true
    resolveMemorialQrToken(token)
      .then((result) => {
        if (active && result?.slug) navigate(`/memorial/${encodeURIComponent(result.slug)}`, { replace: true })
        else if (active) setError('This QR code is invalid or its memorial is not publicly available.')
      })
      .catch((resolveError) => {
        if (active) setError(resolveError.message || 'This QR code could not be verified.')
      })
    return () => { active = false }
  }, [navigate, token])

  return <section className="page-shell flex min-h-[60vh] items-center justify-center py-16">
    <div className="w-full max-w-lg rounded-3xl border border-stone-light bg-paper p-8 text-center shadow-sm">
      {error ? <><span className="mx-auto grid size-14 place-items-center rounded-2xl bg-amber-50 text-amber-800"><AlertCircle size={27} /></span><h1 className="mt-5 font-display text-3xl text-forest">Memorial unavailable</h1><p className="mt-3 text-sm leading-6 text-stone">{error}</p><Link to="/" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-forest px-5 text-sm font-semibold text-paper">Return to EverRest</Link></> : <><span className="mx-auto grid size-14 place-items-center rounded-2xl bg-sage-light text-forest"><QrCode size={27} /></span><h1 className="mt-5 font-display text-3xl text-forest">Opening this memorial</h1><p className="mt-3 text-sm text-stone">EverRest is securely checking this QR code and its public memorial.</p><LoaderCircle className="mx-auto mt-6 animate-spin text-forest" size={22} aria-label="Loading" /></>}
    </div>
  </section>
}
