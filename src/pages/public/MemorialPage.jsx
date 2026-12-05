import { useCallback, useEffect, useRef, useState } from 'react'
import { AudioLines, CalendarDays, Check, ChevronLeft, ChevronRight, Film, Heart, Link as LinkIcon, LockKeyhole, MapPin, Share2, Sprout } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { fetchPublicCemeteryById } from '../../services/cemeteryService.js'
import {
  checkFamilyMemorialAccess, fetchPublishedMemorialRecords, fetchPublicMemorialPhotos,
  fetchPublicMemorialMessages, fetchPublicMemoryJourney, fetchPublicPremiumMedia,
  listMyMemorialContributions, requestPremiumMediaUrl, submitMemorialContribution,
  uploadFamilyContributionPhoto,
} from '../../services/memorialService.js'
import { fetchMyLatestSubscription, hasCurrentPremiumAccess } from '../../services/subscriptionService.js'

function formatDate(dateValue) {
  if (!dateValue) return ''
  const date = new Date(`${dateValue}T00:00:00`)
  return Number.isNaN(date.getTime()) ? dateValue : new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' }).format(date)
}

function MediaIcon({ kind, size = 22 }) { return kind === 'video' ? <Film size={size} /> : <AudioLines size={size} /> }

function FamilyContributionForm({ memorial, user, onSubmitted }) {
  const [allowed, setAllowed] = useState(false)
  const [items, setItems] = useState([])
  const [type, setType] = useState('memory_event')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [eventYear, setEventYear] = useState('')
  const [caption, setCaption] = useState('')
  const [altText, setAltText] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([checkFamilyMemorialAccess(memorial.deceased_record_id, user.id), listMyMemorialContributions(memorial.deceased_record_id)])
      .then(([access, contributions]) => { if (active) { setAllowed(access && memorial.family_contributions_enabled); setItems(contributions) } })
      .catch(() => { if (active) setAllowed(false) })
    return () => { active = false }
  }, [memorial.deceased_record_id, memorial.family_contributions_enabled, user.id])

  if (!allowed) return null

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      if (type === 'photo' && !file) throw new Error('Choose a photograph to submit.')
      if ((type === 'photo' || type === 'memory_event') && file && !altText.trim()) throw new Error('Describe the photograph for accessibility.')
      let storagePath = null
      if ((type === 'photo' || (type === 'memory_event' && file)) && file) storagePath = await uploadFamilyContributionPhoto(memorial.deceased_record_id, user.id, file)
      const payload = { deceased_record_id: memorial.deceased_record_id, contributor_user_id: user.id, contribution_type: type, title: type === 'memory_event' ? title.trim() : null, content_text: ['biography', 'memory_event', 'memorial_message'].includes(type) ? content.trim() : null, occurred_on: type === 'memory_event' ? eventDate || null : null, occurred_year: type === 'memory_event' && !eventDate && eventYear ? Number(eventYear) : null, storage_path: storagePath, caption: caption.trim() || null, alt_text: altText.trim() || null }
      const item = await submitMemorialContribution(payload)
      setItems((current) => [item, ...current]); setTitle(''); setContent(''); setEventDate(''); setEventYear(''); setCaption(''); setAltText(''); setFile(null); event.target.reset()
      setNotice('Your contribution was sent for administrator review. It will remain private until approved.')
      onSubmitted?.()
    } catch (submitError) { setError(submitError.message || 'Could not submit this contribution.') }
    finally { setBusy(false) }
  }

  return <section className="mt-12 rounded-3xl bg-sage-light/70 p-6 sm:p-8">
    <p className="text-xs font-bold uppercase tracking-[0.18em] text-forest-soft">Family memories</p><h2 className="mt-2 font-display text-3xl text-forest">Add to this memorial</h2>
    <p className="mt-2 text-sm leading-6 text-stone">Your suggestions are private until a cemetery administrator reviews them.</p>
    {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}{notice && <p className="mt-4 rounded-xl bg-white p-3 text-sm text-forest" role="status">{notice}</p>}
    <form onSubmit={submit} className="mt-5 grid gap-4 md:grid-cols-2">
      <label className="text-sm font-semibold text-forest">What would you like to suggest?<select value={type} onChange={(event) => { setType(event.target.value); setFile(null) }} className="mt-2 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 text-sm font-normal"><option value="memory_event">Memory Journey event</option><option value="photo">Photograph</option><option value="biography">Biography update</option><option value="memorial_message">Memorial message</option></select></label>
      {type === 'memory_event' && <><label className="text-sm font-semibold text-forest">Event title<input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 text-sm font-normal" /></label><div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold text-forest">Date<input type="date" value={eventDate} onChange={(event) => { setEventDate(event.target.value); setEventYear('') }} className="mt-2 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 text-sm font-normal" /></label><label className="text-sm font-semibold text-forest">Or year<input type="number" min="1000" max="9999" value={eventYear} onChange={(event) => { setEventYear(event.target.value); setEventDate('') }} className="mt-2 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 text-sm font-normal" /></label></div></>}
      {type !== 'photo' && <label className="text-sm font-semibold text-forest md:col-span-2">{type === 'biography' ? 'Suggested biography' : type === 'memory_event' ? 'Description' : 'Your memorial message'}<textarea required maxLength={5000} rows={4} value={content} onChange={(event) => setContent(event.target.value)} className="mt-2 w-full rounded-xl border border-stone-light bg-white px-3 py-3 text-sm font-normal" /></label>}
      {(type === 'photo' || type === 'memory_event') && <label className="text-sm font-semibold text-forest">Photograph {type === 'photo' ? '' : '(optional)'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" required={type === 'photo'} onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="mt-2 block min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 py-2 text-xs font-normal" /></label>}
      {(type === 'photo' || (type === 'memory_event' && file)) && <><label className="text-sm font-semibold text-forest">Caption (optional)<input maxLength={500} value={caption} onChange={(event) => setCaption(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 text-sm font-normal" /></label><label className="text-sm font-semibold text-forest md:col-span-2">Image description for accessibility<input required maxLength={300} value={altText} onChange={(event) => setAltText(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 text-sm font-normal" /></label></>}
      <button disabled={busy} className="min-h-11 w-fit rounded-full bg-forest px-6 text-sm font-semibold text-paper disabled:opacity-60">{busy ? 'Submitting…' : 'Send for review'}</button>
    </form>
    {items.length > 0 && <div className="mt-6 border-t border-forest/10 pt-4"><h3 className="text-sm font-semibold text-forest">Your submissions</h3><ul className="mt-2 space-y-2 text-sm text-stone">{items.map((item) => <li key={item.id}>{item.contribution_type.replaceAll('_', ' ')} · {item.moderation_status} · {formatDate(item.created_at.slice(0, 10))}</li>)}</ul></div>}
  </section>
}

export default function MemorialPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  const [memorial, setMemorial] = useState(null)
  const [photos, setPhotos] = useState([])
  const [journey, setJourney] = useState([])
  const [messages, setMessages] = useState([])
  const [cemetery, setCemetery] = useState(null)
  const [media, setMedia] = useState([])
  const [subscription, setSubscription] = useState(null)
  const [signedMedia, setSignedMedia] = useState({})
  const [loadingMediaId, setLoadingMediaId] = useState('')
  const [selectedPhoto, setSelectedPhoto] = useState(null)
  const [sharing, setSharing] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mediaError, setMediaError] = useState('')
  const premiumAccess = hasCurrentPremiumAccess(subscription)
  const userId = user?.id ?? null
  const retriedMediaRef = useRef(new Set())

  const loadMemorial = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const records = await fetchPublishedMemorialRecords({ slug, limit: 1 })
      const record = records[0]
      if (!record) { setMemorial(null); setPhotos([]); setJourney([]); setMessages([]); setMedia([]); return }
      // Only the memorial record itself is essential. Photos, media, subscription and map details
      // are optional, so one failing request must not replace the whole page with an error.
      const optional = (promise, fallback) => promise.catch((optionalError) => { console.error('Optional memorial section failed:', optionalError?.message || optionalError); return fallback })
      const [photoList, journeyList, messageList, mediaList, currentSubscription, cemeteryInfo] = await Promise.all([
        record.show_photos ? optional(fetchPublicMemorialPhotos(record.deceased_record_id), []) : Promise.resolve([]),
        record.show_memory_journey ? optional(fetchPublicMemoryJourney(record.deceased_record_id), []) : Promise.resolve([]),
        optional(fetchPublicMemorialMessages(record.deceased_record_id), []),
        optional(fetchPublicPremiumMedia(record.deceased_record_id), []),
        userId ? optional(fetchMyLatestSubscription(userId), null) : Promise.resolve(null),
        record.cemetery_id ? optional(fetchPublicCemeteryById(record.cemetery_id), null) : Promise.resolve(null),
      ])
      setMemorial(record); setPhotos(photoList); setJourney(journeyList); setMessages(messageList); setMedia(mediaList); setSubscription(currentSubscription); setCemetery(cemeteryInfo); setSignedMedia({})
    } catch (loadError) { setError(loadError.message || 'Could not load this memorial. Please try again.') }
    finally { setLoading(false) }
  }, [slug, userId])

  useEffect(() => { void loadMemorial() }, [loadMemorial])

  async function loadPremiumMedia(item) {
    setLoadingMediaId(item.id); setMediaError('')
    try { const result = await requestPremiumMediaUrl(item.id); setSignedMedia((current) => ({ ...current, [item.id]: result.signedUrl })) }
    catch (requestError) { setMediaError(requestError.message || 'Could not open this Premium memory.') }
    finally { setLoadingMediaId('') }
  }

  // Signed links are temporary. If playback fails (expired link, network blip), ask for a fresh
  // link once automatically before showing an error, so the visitor never has to reload the page.
  async function handleMediaPlaybackError(item) {
    if (retriedMediaRef.current.has(item.id)) {
      setMediaError('This memory could not be played. Check your connection and press Play again.')
      setSignedMedia((current) => { const next = { ...current }; delete next[item.id]; return next })
      retriedMediaRef.current.delete(item.id)
      return
    }
    retriedMediaRef.current.add(item.id)
    await loadPremiumMedia(item)
  }

  async function shareMemorial() {
    const url = window.location.href
    setSharing('')
    try {
      if (navigator.share) await navigator.share({ title: `${memorial.public_name} — EverRest`, url })
      else { await navigator.clipboard.writeText(url); setSharing('Memorial link copied.') }
    } catch (shareError) {
      if (shareError?.name !== 'AbortError') setSharing('Copy this address to share the memorial.')
    }
  }

  useEffect(() => {
    function closeOnEscape(event) { if (event.key === 'Escape') setSelectedPhoto(null) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [])

  if (loading) return <section className="page-shell flex min-h-[60vh] items-center justify-center py-16 text-stone" role="status">Opening this memorial…</section>
  if (error) return <section className="page-shell min-h-[60vh] py-16"><p className="rounded-2xl bg-red-50 p-5 text-sm text-red-800" role="alert">{error}</p></section>
  if (!memorial) return <section className="page-shell flex min-h-[60vh] flex-col items-center justify-center py-16 text-center"><Sprout className="text-sage" size={34} /><h1 className="mt-5 font-display text-4xl text-forest">This memorial isn’t available</h1><p className="mt-3 text-sm text-stone">It may be unpublished or the link may be incorrect.</p><Link to="/find" className="mt-6 text-sm font-semibold text-forest underline underline-offset-4">Search public memorials</Link></section>

  const profilePhoto = photos.find((photo) => photo.is_profile && photo.signedUrl) ?? photos.find((photo) => photo.signedUrl)
  const mapUrl = memorial.cemetery_id && memorial.plot_id ? `/cemeteries/${memorial.cemetery_id}/map?memorial=${encodeURIComponent(memorial.public_slug)}` : null
  const directionsUrl = cemetery?.latitude != null && cemetery?.longitude != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${cemetery.latitude},${cemetery.longitude}`)}`
    : null

  return <article className="pb-16">
    <section className="bg-sage-light/55 py-10 sm:py-16">
      <div className="page-shell mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-[minmax(260px,0.78fr)_1.22fr]">
        <div className="overflow-hidden rounded-[2rem] bg-white shadow-[0_24px_70px_-45px_rgba(16,44,37,0.55)]">
          {profilePhoto ? <button type="button" onClick={() => setSelectedPhoto(profilePhoto)} aria-label="Open profile photograph" className="block w-full"><img src={profilePhoto.signedUrl} alt={profilePhoto.alt_text || `Portrait of ${memorial.public_name}`} className="aspect-[4/4.4] w-full object-cover" /></button> : <div className="grid aspect-[4/4.4] place-items-center bg-gradient-to-br from-[#e8e9df] to-[#d6dfd1] text-forest"><Sprout size={52} strokeWidth={1.2} /><span className="sr-only">No public portrait has been provided</span></div>}
        </div>
        <div className="py-3">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-forest-soft">A life remembered</p>
          <h1 className="mt-4 font-display text-4xl tracking-[-0.045em] text-forest sm:text-6xl">{memorial.public_name}</h1>
          {(memorial.date_of_birth || memorial.date_of_death || memorial.birth_year || memorial.death_year) && <p className="mt-5 flex items-center gap-2 text-sm text-stone"><CalendarDays size={17} />{memorial.date_of_birth ? formatDate(memorial.date_of_birth) : (memorial.birth_year ?? '—')} – {memorial.date_of_death ? formatDate(memorial.date_of_death) : (memorial.death_year ?? '—')}</p>}
          {memorial.short_biography && <p className="mt-6 max-w-2xl text-base leading-8 text-stone">{memorial.short_biography}</p>}
          {memorial.cemetery_name && <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-forest"><MapPin size={17} />{memorial.cemetery_name}{memorial.section_name ? ` · ${memorial.section_name}` : ''}{memorial.row_label ? ` · ${memorial.row_label}` : ''}{memorial.plot_number ? ` · Plot ${memorial.plot_number}` : ''}</p>}
          {memorial.place_of_birth && <p className="mt-3 text-sm text-stone">Born in {memorial.place_of_birth}</p>}
          <div className="mt-7 flex flex-wrap gap-3"><button type="button" onClick={() => void shareMemorial()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-paper"><Share2 size={16} />Share memorial</button>{mapUrl && <Link to={mapUrl} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/25 px-5 text-sm font-semibold text-forest"><MapPin size={16} />Locate grave</Link>}{directionsUrl && <a href={directionsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/25 px-5 text-sm font-semibold text-forest">Get directions</a>}</div>
          {sharing && <p className="mt-3 text-sm text-forest" role="status">{sharing}</p>}
        </div>
      </div>
    </section>

    <div className="page-shell mx-auto max-w-5xl">
      {memorial.personal_description && <section className="border-b border-stone-light py-10 sm:py-12"><p className="text-xs font-bold uppercase tracking-[0.18em] text-forest-soft">Remembering</p><p className="mt-3 max-w-3xl whitespace-pre-line text-base leading-8 text-stone">{memorial.personal_description}</p></section>}

      {memorial.show_photos && <section className="py-12 sm:py-16"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-forest-soft">Photographs</p><h2 className="mt-2 font-display text-3xl text-forest sm:text-4xl">A few moments to hold close</h2></div><p className="max-w-md text-sm leading-6 text-stone">Approved photographs are available to everyone.</p></div>
        {photos.length ? <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{photos.map((photo) => <figure key={photo.id} className="overflow-hidden rounded-2xl bg-paper shadow-sm"><button type="button" onClick={() => setSelectedPhoto(photo)} className="block w-full"><img src={photo.signedUrl} alt={photo.alt_text || photo.caption || `Photograph from ${memorial.public_name}'s memorial`} loading="lazy" className="aspect-[4/3] w-full object-cover transition duration-300 hover:scale-[1.02]" /></button><figcaption className="p-4 text-sm text-stone">{photo.caption || photo.alt_text}{photo.photo_date && <span className="mt-1 block text-xs text-stone/80">{formatDate(photo.photo_date)}</span>}</figcaption></figure>)}</div> : <p className="mt-6 rounded-2xl bg-paper p-5 text-sm text-stone">No approved photographs have been added yet.</p>}</section>}

      {memorial.show_memory_journey && journey.length > 0 && <section className="border-t border-stone-light py-12 sm:py-16"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-forest-soft">Memory Journey</p><h2 className="mt-2 font-display text-3xl text-forest sm:text-4xl">A life in moments</h2></div><ol className="relative mt-8 space-y-0 before:absolute before:bottom-5 before:left-[9px] before:top-3 before:w-px before:bg-sage">{journey.map((item) => <li key={item.id} className="relative grid gap-4 pb-8 pl-9 last:pb-0 sm:grid-cols-[140px_1fr] sm:gap-7"><span className="absolute left-0 top-1 size-[19px] rounded-full border-[5px] border-paper bg-sage shadow-[0_0_0_1px_theme(colors.sage)]" /><time className="text-sm font-semibold text-forest">{item.occurred_on ? formatDate(item.occurred_on) : item.occurred_year || 'A cherished moment'}</time><article className="rounded-2xl bg-paper p-5 shadow-sm"><h3 className="font-display text-2xl text-forest">{item.title}</h3>{item.description && <p className="mt-2 whitespace-pre-line text-sm leading-7 text-stone">{item.description}</p>}{item.photoUrl && <figure className="mt-4 overflow-hidden rounded-xl"><img src={item.photoUrl} alt={item.photo_alt_text || item.title} loading="lazy" className="max-h-[420px] w-full object-cover" />{item.photo_caption && <figcaption className="bg-ivory p-3 text-xs text-stone">{item.photo_caption}</figcaption>}</figure>}</article></li>)}</ol></section>}

      {memorial.show_location && memorial.cemetery_name && <section className="border-t border-stone-light py-10"><div className="rounded-3xl bg-sage-light/65 p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.18em] text-forest-soft">Grave location</p><h2 className="mt-2 font-display text-3xl text-forest">Visit the resting place</h2><p className="mt-3 text-sm leading-6 text-stone">{[memorial.cemetery_name, memorial.section_name, memorial.row_label && `Row ${memorial.row_label}`, memorial.plot_number && `Plot ${memorial.plot_number}`].filter(Boolean).join(' · ')}</p><div className="mt-5 flex flex-wrap gap-3">{mapUrl && <Link to={mapUrl} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-paper"><MapPin size={16} />View on cemetery map</Link>}{directionsUrl && <a href={directionsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-forest/25 px-5 text-sm font-semibold text-forest">Get directions</a>}</div></div></section>}

      {media.length > 0 && <section className="border-t border-stone-light py-10"><div className="rounded-3xl border border-stone-light bg-paper p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.18em] text-forest-soft">More memories</p><h2 className="mt-2 font-display text-3xl text-forest">Video and voice memories</h2><p className="mt-2 text-sm leading-6 text-stone">Approved photographs remain free. Videos and voice notes are available to active Premium members.</p>{mediaError && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{mediaError}</p>}<div className="mt-5 grid gap-3 sm:grid-cols-2">{media.map((item) => <article key={item.id} className="rounded-2xl bg-ivory p-4"><div className="flex items-center gap-3 text-forest"><span className="grid size-10 place-items-center rounded-full bg-sage-light"><MediaIcon kind={item.media_kind} size={19} /></span><div><h3 className="font-semibold">{item.title || (item.media_kind === 'video' ? 'Memorial video' : 'Voice memory')}</h3><p className="text-xs text-stone">{premiumAccess ? 'Premium memory' : 'Premium access required'}</p></div></div>{item.description && <p className="mt-3 text-sm text-stone">{item.description}</p>}{signedMedia[item.id] ? item.media_kind === 'video' ? <video controls playsInline preload="metadata" src={signedMedia[item.id]} onLoadedMetadata={() => retriedMediaRef.current.delete(item.id)} onError={() => void handleMediaPlaybackError(item)} className="mt-3 w-full rounded-xl" /> : <audio controls preload="metadata" src={signedMedia[item.id]} onLoadedMetadata={() => retriedMediaRef.current.delete(item.id)} onError={() => void handleMediaPlaybackError(item)} className="mt-3 w-full" /> : premiumAccess ? <button type="button" disabled={loadingMediaId === item.id} onClick={() => void loadPremiumMedia(item)} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-forest/20 px-4 text-sm font-semibold text-forest disabled:opacity-50">{loadingMediaId === item.id ? 'Preparing…' : <><PlayIcon />Play memory</>}</button> : <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-forest/10 bg-white/70 p-3"><span className="inline-flex items-center gap-2 text-xs font-semibold text-stone"><LockKeyhole size={15} />Locked for Free visitors</span><Link to={user ? '/subscriptions' : '/login'} className="text-xs font-semibold text-forest underline">{user ? 'View Premium plans' : 'Sign in to subscribe'}</Link></div>}</article>)}</div>{!premiumAccess && <Link to="/subscriptions" className="mt-4 inline-block text-sm font-semibold text-forest underline">Compare membership plans</Link>}</div></section>}

      {messages.length > 0 && <section className="border-t border-stone-light py-10"><p className="text-xs font-bold uppercase tracking-[0.18em] text-forest-soft">Words of remembrance</p><h2 className="mt-2 font-display text-3xl text-forest">Messages from loved ones</h2><div className="mt-5 grid gap-3 md:grid-cols-2">{messages.map((message) => <blockquote key={message.id} className="rounded-2xl bg-paper p-5 text-sm leading-7 text-stone"><Heart size={16} className="mb-2 text-sage" />{message.message_text}<footer className="mt-3 text-xs font-semibold text-forest">{message.author_display_name}</footer></blockquote>)}</div></section>}

      {user && memorial.family_contributions_enabled && <FamilyContributionForm key={`${memorial.deceased_record_id}-${user.id}`} memorial={memorial} user={user} onSubmitted={() => {}} />}
      <div className="mt-10 flex flex-wrap gap-5 border-t border-stone-light pt-6 text-sm"><Link to="/find" className="font-semibold text-forest underline">Search memorials</Link><button type="button" onClick={() => void shareMemorial()} className="inline-flex items-center gap-2 font-semibold text-forest underline"><LinkIcon size={15} />Copy or share this link</button></div>
    </div>

    {selectedPhoto && <div role="dialog" aria-modal="true" aria-label="Memorial photograph" onClick={() => setSelectedPhoto(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-[#102c25]/90 p-4"><button type="button" aria-label="Close photograph" onClick={() => setSelectedPhoto(null)} className="absolute right-5 top-5 rounded-full bg-white/10 px-4 py-2 text-sm text-white">Close</button><button type="button" aria-label="Previous photograph" onClick={(event) => { event.stopPropagation(); const index = photos.findIndex((photo) => photo.id === selectedPhoto.id); setSelectedPhoto(photos[(index - 1 + photos.length) % photos.length]) }} className="absolute left-3 grid size-11 place-items-center rounded-full bg-white/15 text-white sm:left-6"><ChevronLeft /></button><figure onClick={(event) => event.stopPropagation()} className="max-h-full max-w-5xl"><img src={selectedPhoto.signedUrl} alt={selectedPhoto.alt_text || selectedPhoto.caption || 'Memorial photograph'} className="max-h-[78vh] max-w-full rounded-2xl object-contain" /><figcaption className="mt-3 text-center text-sm text-white/85">{selectedPhoto.caption || selectedPhoto.alt_text}</figcaption></figure><button type="button" aria-label="Next photograph" onClick={(event) => { event.stopPropagation(); const index = photos.findIndex((photo) => photo.id === selectedPhoto.id); setSelectedPhoto(photos[(index + 1) % photos.length]) }} className="absolute right-3 grid size-11 place-items-center rounded-full bg-white/15 text-white sm:right-6"><ChevronRight /></button></div>}
  </article>
}

function PlayIcon() { return <span aria-hidden="true" className="text-base">▶</span> }
