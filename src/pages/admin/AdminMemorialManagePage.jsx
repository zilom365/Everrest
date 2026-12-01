import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AdminHeader, AdminMessage, ConfirmButton, EmptyState, FormField, TextAreaField } from '../../components/admin/AdminPrimitives.jsx'
import {
  addAdminMemorialPhoto, deleteAdminMemorialPhoto, deleteAdminMemoryEvent, getAdminDeceasedRecord,
  grantAdminMemorialFamilyAccess, listAdminMemorialContributions, listAdminMemorialFamilyAccess,
  listAdminMemorialPhotos, listAdminMemoryJourney, reorderAdminMemoryEvents,
  reviewAdminMemorialContribution, revokeAdminMemorialFamilyAccess, saveAdminMemoryEvent,
  signedMemorialPhotoUrl, updateAdminMemorialPhoto, uploadAdminMemorialPhoto,
} from '../../services/adminMemorialService.js'
import {
  deleteAdminMemorialMedia, formatMediaFileSize, listAdminMemorialMedia,
  replaceAdminMemorialMedia, updateAdminMemorialMedia, uploadAdminMemorialMedia,
} from '../../services/adminMediaService.js'

const blankEvent = { title: '', description: '', occurred_on: '', occurred_year: '', is_public: false, photo_caption: '', photo_alt_text: '' }
const typeLabels = { photo: 'Photograph', biography: 'Biography suggestion', memory_event: 'Memory Journey event', memorial_message: 'Memorial message' }

export default function AdminMemorialManagePage() {
  const { recordId } = useParams()
  const [record, setRecord] = useState(null)
  const [photos, setPhotos] = useState([])
  const [photoDrafts, setPhotoDrafts] = useState({})
  const [photoFile, setPhotoFile] = useState(null)
  const [premiumMedia, setPremiumMedia] = useState([])
  const [mediaDrafts, setMediaDrafts] = useState({})
  const [mediaKind, setMediaKind] = useState('video')
  const [mediaTitle, setMediaTitle] = useState('')
  const [mediaDescription, setMediaDescription] = useState('')
  const [mediaFile, setMediaFile] = useState(null)
  const [publishMediaOnUpload, setPublishMediaOnUpload] = useState(true)
  const [event, setEvent] = useState(blankEvent)
  const [eventFile, setEventFile] = useState(null)
  const [editingEventId, setEditingEventId] = useState('')
  const [events, setEvents] = useState([])
  const [familyAccess, setFamilyAccess] = useState([])
  const [familyEmail, setFamilyEmail] = useState('')
  const [contributions, setContributions] = useState([])
  const [contributionImageUrls, setContributionImageUrls] = useState({})
  const [loading, setLoading] = useState(true)
  const [toolsLoading, setToolsLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refresh() {
    setLoading(!record)
    setToolsLoading(true)
    setError('')
    try {
      // Load the core record first. A slow optional list should not hide the
      // entire page or make a valid memorial appear missing.
      const memorial = await getAdminDeceasedRecord(recordId)
      setRecord(memorial)
      setLoading(false)
      const labels = ['Photographs', 'Memory Journey', 'Family access', 'Family contributions', 'Premium media']
      const results = await Promise.allSettled([
        listAdminMemorialPhotos(recordId), listAdminMemoryJourney(recordId),
        listAdminMemorialFamilyAccess(recordId), listAdminMemorialContributions(recordId),
        listAdminMemorialMedia(recordId),
      ])
      const values = results.map((result) => result.status === 'fulfilled' ? result.value : [])
      const loadErrors = results.flatMap((result, index) => result.status === 'rejected'
        ? [`${labels[index]}: ${result.reason?.message || 'request failed'}`]
        : [])
      const [photoRows, eventRows, familyRows, contributionRows, mediaRows] = values
      const photosWithUrls = await Promise.all(photoRows.map(async (item) => ({ ...item, preview: await signedMemorialPhotoUrl(item.storage_path).catch(() => null) })))
      const pendingImageEntries = await Promise.all(contributionRows.filter((row) => row.storage_path).map(async (item) => [item.id, await signedMemorialPhotoUrl(item.storage_path).catch(() => null)]))
      const pendingImages = Object.fromEntries(pendingImageEntries)
      setPhotos(photosWithUrls); setPhotoDrafts(Object.fromEntries(photoRows.map((item) => [item.id, { caption: item.caption ?? '', alt_text: item.alt_text ?? '', photo_date: item.photo_date ?? '' }]))); setEvents(eventRows); setFamilyAccess(familyRows); setContributions(contributionRows); setContributionImageUrls(pendingImages)
      setPremiumMedia(mediaRows); setMediaDrafts(Object.fromEntries(mediaRows.map((item) => [item.id, { title: item.title ?? '', description: item.description ?? '' }])))
      if (loadErrors.length) setError(`Some memorial tools did not load. ${loadErrors.join(' · ')}`)
    } catch (loadError) { setError(loadError.message || 'Could not load memorial tools.') }
    finally { setLoading(false); setToolsLoading(false) }
  }

  useEffect(() => { void refresh() }, [recordId])

  async function uploadPhoto(eventObject) {
    eventObject.preventDefault(); setBusy(true); setError(''); setNotice('')
    const form = eventObject.currentTarget
    const photoDetails = {
      caption: form.caption.value.trim() || null,
      alt_text: form.alt_text.value.trim(),
      photo_date: form.photo_date.value || null,
      is_profile: form.is_profile.checked,
    }
    try {
      if (!photoFile) throw new Error('Choose a photograph to upload.')
      const path = await uploadAdminMemorialPhoto(recordId, photoFile)
      const savedPhoto = await addAdminMemorialPhoto({ deceased_record_id: recordId, storage_path: path, ...photoDetails, sort_order: photos.length + 1 })
      const newPhoto = { ...savedPhoto, preview: null }
      setPhotos((current) => [...(photoDetails.is_profile ? current.map((item) => ({ ...item, is_profile: false })) : current), newPhoto].sort((a, b) => Number(b.is_profile) - Number(a.is_profile)))
      setPhotoDrafts((current) => ({ ...current, [savedPhoto.id]: { caption: savedPhoto.caption ?? '', alt_text: savedPhoto.alt_text ?? '', photo_date: savedPhoto.photo_date ?? '' } }))
      form.reset(); setPhotoFile(null); setNotice('Photograph uploaded and approved for public viewing.')
      void signedMemorialPhotoUrl(path).then((preview) => setPhotos((current) => current.map((item) => item.id === savedPhoto.id ? { ...item, preview } : item))).catch(() => {})
    } catch (uploadError) { setError(uploadError.message || 'Could not upload this photograph.') }
    finally { setBusy(false) }
  }

  async function savePhoto(photo) {
    const draft = photoDrafts[photo.id] ?? {}
    setBusy(true); setError(''); setNotice('')
    try {
      await updateAdminMemorialPhoto(photo.id, { caption: draft.caption?.trim() || null, alt_text: draft.alt_text?.trim() || null, photo_date: draft.photo_date || null })
      setNotice('Photograph details saved.'); await refresh()
    } catch (saveError) { setError(saveError.message || 'Could not save photograph details.') }
    finally { setBusy(false) }
  }

  async function setProfilePhoto(photo) {
    setBusy(true); setError(''); setNotice('')
    try { await updateAdminMemorialPhoto(photo.id, { is_profile: true }); setNotice('Profile photograph updated.'); await refresh() }
    catch (saveError) { setError(saveError.message || 'Could not update the profile photograph.') }
    finally { setBusy(false) }
  }

  async function removePhoto(photo) {
    setBusy(true); setError(''); setNotice('')
    try { await deleteAdminMemorialPhoto(photo); setNotice('Photograph deleted.'); await refresh() }
    catch (deleteError) { setError(deleteError.message || 'Could not delete this photograph.') }
    finally { setBusy(false) }
  }

  async function uploadPremiumMedia(eventObject) {
    eventObject.preventDefault(); setBusy(true); setError(''); setNotice('')
    const form = eventObject.currentTarget
    try {
      if (!mediaFile) throw new Error('Choose a video or voice-note file.')
      const saved = await uploadAdminMemorialMedia(recordId, {
        mediaKind, file: mediaFile, title: mediaTitle, description: mediaDescription,
        approvalStatus: publishMediaOnUpload ? 'approved' : 'pending',
        sortOrder: premiumMedia.length + 1,
      })
      setMediaFile(null); setMediaTitle(''); setMediaDescription('')
      form.reset()
      setPublishMediaOnUpload(true)
      setNotice(publishMediaOnUpload ? 'Premium media uploaded and published.' : 'Premium media uploaded as a draft.')
      await refresh()
      if (saved.cleanupWarning) setNotice('Media saved, but the previous storage object could not be cleaned up: ' + saved.cleanupWarning)
    } catch (uploadError) { setError(uploadError.message || 'Could not upload this media file.') }
    finally { setBusy(false) }
  }

  async function savePremiumMedia(item) {
    const draft = mediaDrafts[item.id] ?? {}
    setBusy(true); setError(''); setNotice('')
    try {
      await updateAdminMemorialMedia(item.id, { title: draft.title, description: draft.description })
      setNotice('Media details saved.'); await refresh()
    } catch (saveError) { setError(saveError.message || 'Could not save media details.') }
    finally { setBusy(false) }
  }

  async function togglePremiumMediaPublication(item) {
    const nextStatus = item.approval_status === 'approved' ? 'pending' : 'approved'
    setBusy(true); setError(''); setNotice('')
    try {
      await updateAdminMemorialMedia(item.id, { approval_status: nextStatus })
      setNotice(nextStatus === 'approved' ? 'Premium media published.' : 'Premium media unpublished.')
      await refresh()
    } catch (saveError) { setError(saveError.message || 'Could not update media publication.') }
    finally { setBusy(false) }
  }

  async function removePremiumMedia(item) {
    setBusy(true); setError(''); setNotice('')
    try { await deleteAdminMemorialMedia(item); setNotice('Premium media deleted.'); await refresh() }
    catch (deleteError) { setError(deleteError.message || 'Could not delete this media.') }
    finally { setBusy(false) }
  }

  async function replacePremiumMedia(item, file) {
    if (!file) return
    setBusy(true); setError(''); setNotice('')
    try {
      const updated = await replaceAdminMemorialMedia(item, file)
      setNotice(updated.cleanupWarning ? `Media replaced, but the old file cleanup failed: ${updated.cleanupWarning}` : 'Media file replaced successfully.')
      await refresh()
    } catch (replaceError) { setError(replaceError.message || 'Could not replace this media file.') }
    finally { setBusy(false) }
  }

  function beginEditEvent(item) {
    setEditingEventId(item.id)
    setEvent({ title: item.title, description: item.description ?? '', occurred_on: item.occurred_on ?? '', occurred_year: item.occurred_year ?? '', is_public: item.is_public, photo_caption: item.photo_caption ?? '', photo_alt_text: item.photo_alt_text ?? '' })
    setEventFile(null)
  }

  async function saveEvent(eventObject) {
    eventObject.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      let photoPath = events.find((item) => item.id === editingEventId)?.photo_path ?? null
      if (eventFile) photoPath = await uploadAdminMemorialPhoto(recordId, eventFile)
      const payload = { deceased_record_id: recordId, title: event.title.trim(), description: event.description.trim() || null, occurred_on: event.occurred_on || null, occurred_year: event.occurred_on ? null : (event.occurred_year ? Number(event.occurred_year) : null), is_public: event.is_public, sort_order: editingEventId ? events.find((item) => item.id === editingEventId)?.sort_order : events.length + 1, photo_path: photoPath, photo_caption: event.photo_caption.trim() || null, photo_alt_text: event.photo_alt_text.trim() || null }
      await saveAdminMemoryEvent(payload, editingEventId || null)
      setEvent(blankEvent); setEditingEventId(''); setEventFile(null); setNotice('Memory Journey event saved.'); await refresh()
    } catch (saveError) { setError(saveError.message || 'Could not save the Memory Journey event.') }
    finally { setBusy(false) }
  }

  async function removeEvent(item) {
    setBusy(true); setError(''); setNotice('')
    try { await deleteAdminMemoryEvent(item.id); setNotice('Memory Journey event deleted.'); await refresh() }
    catch (deleteError) { setError(deleteError.message || 'Could not delete this event.') }
    finally { setBusy(false) }
  }

  async function moveEvent(index, direction) {
    const next = [...events]; const target = index + direction
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setBusy(true); setError(''); setNotice('')
    try { await reorderAdminMemoryEvents(next); setNotice('Memory Journey order updated.'); await refresh() }
    catch (saveError) { setError(saveError.message || 'Could not reorder events.') }
    finally { setBusy(false) }
  }

  async function addFamilyAccess(eventObject) {
    eventObject.preventDefault(); setBusy(true); setError(''); setNotice('')
    try { await grantAdminMemorialFamilyAccess(recordId, familyEmail); setFamilyEmail(''); setNotice('Family member access granted. They can submit suggestions for administrator review.'); await refresh() }
    catch (grantError) { setError(grantError.message || 'Could not grant family access.') }
    finally { setBusy(false) }
  }

  async function revokeFamily(permission) {
    setBusy(true); setError(''); setNotice('')
    try { await revokeAdminMemorialFamilyAccess(permission.permission_id); setNotice('Family access revoked.'); await refresh() }
    catch (revokeError) { setError(revokeError.message || 'Could not revoke family access.') }
    finally { setBusy(false) }
  }

  async function review(item, decision) {
    setBusy(true); setError(''); setNotice('')
    try { await reviewAdminMemorialContribution(item.id, decision); setNotice(decision === 'approved' ? 'Contribution approved and added to the memorial.' : 'Contribution rejected and kept private.'); await refresh() }
    catch (reviewError) { setError(reviewError.message || 'Could not review this contribution.') }
    finally { setBusy(false) }
  }

  if (loading) return <section className="page-shell py-16 text-center text-stone" role="status">Loading memorial tools…</section>
  if (!record) return <section className="page-shell py-12"><AdminMessage error={error || 'Memorial not found.'}/><Link to="/admin/memorials" className="mt-5 inline-block text-forest underline">Back to deceased records</Link></section>

  return <section className="page-shell py-12 sm:py-16">
    <Link to={`/admin/memorials/${recordId}`} className="text-sm font-semibold text-forest underline">← Memorial details</Link>
    <div className="mt-5"><AdminHeader title="Memorial media, Memory Journey & family" description={`Manage photographs, premium video and voice memories, life events, and family suggestions for ${record.public_name || 'this memorial'}.`} action={record.status === 'published' && !record.archived_at && <Link to={`/memorial/${record.public_slug}`} target="_blank" className="rounded-full border border-forest/20 px-5 py-3 text-sm font-semibold text-forest">Preview public memorial</Link>} /></div>
    <AdminMessage error={error} notice={notice} />

    <section className="mt-8 rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
      <h2 className="font-display text-2xl text-forest">Photographs</h2><p className="mt-2 text-sm text-stone">Approved images are available to free visitors. Use one profile image; image descriptions are required for accessibility.</p>
      <form onSubmit={uploadPhoto} className="mt-5 grid gap-4 rounded-2xl bg-ivory p-4 md:grid-cols-2">
        <label className="block text-sm font-semibold text-forest">Image file<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(eventObject) => setPhotoFile(eventObject.target.files?.[0] ?? null)} required className="mt-2 block min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 py-2 text-xs font-normal" /></label>
        <FormField id="new-photo-date" label="Photo date (optional)" name="photo_date" type="date" />
        <FormField id="new-photo-caption" label="Caption (optional)" name="caption" maxLength={500} />
        <FormField id="new-photo-alt" label="Image description" name="alt_text" required maxLength={300} />
        <label className="flex items-center gap-2 text-sm text-forest"><input type="checkbox" name="is_profile" className="accent-forest" />Use as profile photo</label>
        <button disabled={busy} className="min-h-11 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-60">Upload approved photo</button>
      </form>
      {!photos.length ? <p className="mt-5 text-sm text-stone" role="status">{toolsLoading ? 'Loading photographs…' : 'No photographs yet.'}</p> : <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{photos.map((photo) => <article key={photo.id} className="overflow-hidden rounded-2xl border border-stone-light bg-white">{photo.preview && <img src={photo.preview} alt={photo.alt_text || ''} className="aspect-[4/3] w-full object-cover" />}<div className="space-y-3 p-4"><label className="block text-xs font-semibold text-forest">Caption<input value={photoDrafts[photo.id]?.caption ?? ''} onChange={(eventObject) => setPhotoDrafts((current) => ({ ...current, [photo.id]: { ...current[photo.id], caption: eventObject.target.value } }))} className="mt-1 min-h-10 w-full rounded-xl border border-stone-light px-3 text-sm font-normal" maxLength={500} /></label><label className="block text-xs font-semibold text-forest">Image description<input value={photoDrafts[photo.id]?.alt_text ?? ''} onChange={(eventObject) => setPhotoDrafts((current) => ({ ...current, [photo.id]: { ...current[photo.id], alt_text: eventObject.target.value } }))} className="mt-1 min-h-10 w-full rounded-xl border border-stone-light px-3 text-sm font-normal" maxLength={300} /></label><label className="block text-xs font-semibold text-forest">Photo date<input type="date" value={photoDrafts[photo.id]?.photo_date ?? ''} onChange={(eventObject) => setPhotoDrafts((current) => ({ ...current, [photo.id]: { ...current[photo.id], photo_date: eventObject.target.value } }))} className="mt-1 min-h-10 w-full rounded-xl border border-stone-light px-3 text-sm font-normal" /></label><div className="flex flex-wrap gap-3 text-sm"><button type="button" onClick={() => void savePhoto(photo)} className="font-semibold text-forest underline">Save details</button>{photo.is_profile ? <span className="text-stone">Profile photo</span> : <button type="button" disabled={busy} onClick={() => void setProfilePhoto(photo)} className="font-semibold text-forest underline">Set as profile photo</button>}<ConfirmButton message="Permanently delete this photograph?" disabled={busy} onConfirm={() => removePhoto(photo)} className="font-semibold text-red-800 underline">Delete</ConfirmButton></div></div></article>)}</div>}
    </section>

    <section className="mt-6 rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-forest">Premium videos & voice notes</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-stone">These files stay in private storage. Only visitors with an active Premium subscription can receive a short-lived playback link. Approved public memorials show the title and a locked card to Free visitors.</p>
        </div>
        <span className="rounded-full bg-sage-light px-3 py-1 text-xs font-semibold text-forest">Private storage</span>
      </div>

      <form onSubmit={uploadPremiumMedia} className="mt-5 grid gap-4 rounded-2xl bg-ivory p-4 md:grid-cols-2">
        <label className="block text-sm font-semibold text-forest">Media type
          <select value={mediaKind} onChange={(event) => { setMediaKind(event.target.value); setMediaFile(null) }} className="mt-2 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 text-sm font-normal">
            <option value="video">Memorial video</option>
            <option value="voice_note">Voice note / audio memory</option>
          </select>
        </label>
        <label className="block text-sm font-semibold text-forest">Media file
          <input type="file" required accept={mediaKind === 'video' ? 'video/mp4,video/webm,.mp4,.webm' : 'audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/webm,.mp3,.m4a,.ogg,.wav,.webm'} onChange={(event) => setMediaFile(event.target.files?.[0] ?? null)} className="mt-2 block min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 py-2 text-xs font-normal" />
          <span className="mt-1 block text-xs font-normal text-stone">{mediaKind === 'video' ? 'MP4 or WebM · maximum 100 MB' : 'MP3, M4A, OGG, WAV or WebM · maximum 100 MB'}</span>
        </label>
        <FormField id="premium-media-title" label="Title" required maxLength={180} value={mediaTitle} onChange={(event) => setMediaTitle(event.target.value)} />
        <TextAreaField id="premium-media-description" label="Description (optional)" maxLength={1000} rows={2} value={mediaDescription} onChange={(event) => setMediaDescription(event.target.value)} />
        <label className="flex items-center gap-2 text-sm text-forest md:col-span-2"><input type="checkbox" checked={publishMediaOnUpload} onChange={(event) => setPublishMediaOnUpload(event.target.checked)} className="accent-forest" />Publish this media for Premium members after upload</label>
        <button disabled={busy || !mediaFile || !mediaTitle.trim()} className="min-h-11 w-fit rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-60">{busy ? 'Working…' : 'Upload premium media'}</button>
      </form>

      {!premiumMedia.length ? <p className="mt-5 text-sm text-stone" role="status">{toolsLoading ? 'Loading premium media…' : 'No videos or voice notes have been uploaded for this memorial.'}</p> : <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {premiumMedia.map((item) => {
          const draft = mediaDrafts[item.id] ?? { title: item.title, description: item.description ?? '' }
          const acceptedStatus = item.approval_status === 'approved'
          return <article key={item.id} className="overflow-hidden rounded-2xl border border-stone-light bg-white">
            <div className="border-b border-stone-light bg-ivory p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-forest">{item.media_kind === 'video' ? 'Memorial video' : 'Voice note'}</p>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${acceptedStatus ? 'bg-sage-light text-forest' : 'bg-amber-50 text-amber-900'}`}>{acceptedStatus ? 'Published' : item.approval_status === 'rejected' ? 'Rejected' : 'Unpublished'}</span>
              </div>
              <p className="mt-1 text-xs text-stone">{formatMediaFileSize(item.file_size_bytes)} · {item.content_type || 'Media file'} · {new Date(item.created_at).toLocaleDateString()}</p>
            </div>
            <div className="space-y-3 p-4">
              {item.previewUrl && (item.media_kind === 'video'
                ? <video controls preload="none" src={item.previewUrl} className="max-h-64 w-full rounded-xl bg-black" />
                : <audio controls preload="none" src={item.previewUrl} className="w-full" />)}
              {!item.previewUrl && <p className="rounded-xl bg-ivory p-3 text-xs text-stone">Preview link unavailable. The media record is still listed; check the private Storage permission if this persists.</p>}
              <label className="block text-xs font-semibold text-forest">Title<input value={draft.title ?? ''} onChange={(event) => setMediaDrafts((current) => ({ ...current, [item.id]: { ...current[item.id], title: event.target.value } }))} maxLength={180} className="mt-1 min-h-10 w-full rounded-xl border border-stone-light px-3 text-sm font-normal" /></label>
              <label className="block text-xs font-semibold text-forest">Description<textarea value={draft.description ?? ''} onChange={(event) => setMediaDrafts((current) => ({ ...current, [item.id]: { ...current[item.id], description: event.target.value } }))} maxLength={1000} rows={2} className="mt-1 w-full rounded-xl border border-stone-light px-3 py-2 text-sm font-normal" /></label>
              <label className="block text-xs font-semibold text-forest">Replace file<input type="file" accept={item.media_kind === 'video' ? 'video/mp4,video/webm,.mp4,.webm' : 'audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/webm,.mp3,.m4a,.ogg,.wav,.webm'} onChange={(event) => { const file = event.target.files?.[0]; if (file) void replacePremiumMedia(item, file); event.target.value = '' }} disabled={busy} className="mt-1 block min-h-10 w-full rounded-xl border border-stone-light px-3 py-2 text-xs font-normal" /></label>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <button type="button" disabled={busy} onClick={() => void savePremiumMedia(item)} className="font-semibold text-forest underline disabled:opacity-50">Save details</button>
                <button type="button" disabled={busy} onClick={() => void togglePremiumMediaPublication(item)} className="font-semibold text-forest underline disabled:opacity-50">{acceptedStatus ? 'Unpublish' : 'Publish'}</button>
                <ConfirmButton message={`Permanently delete “${item.title}” and its private file?`} disabled={busy} onConfirm={() => removePremiumMedia(item)} className="font-semibold text-red-800 underline">Delete</ConfirmButton>
              </div>
            </div>
          </article>
        })}
      </div>}
    </section>

    <section className="mt-6 rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
      <h2 className="font-display text-2xl text-forest">Memory Journey</h2><p className="mt-2 text-sm text-stone">Add only verified family-approved life events. Choose either a full date or a year.</p>
      <form onSubmit={saveEvent} className="mt-5 grid gap-4 rounded-2xl bg-ivory p-4 md:grid-cols-2">
        <FormField id="event-title" label="Event title" required maxLength={180} value={event.title} onChange={(eventObject) => setEvent((current) => ({ ...current, title: eventObject.target.value }))} />
        <FormField id="event-date" label="Event date" type="date" value={event.occurred_on} onChange={(eventObject) => setEvent((current) => ({ ...current, occurred_on: eventObject.target.value, occurred_year: '' }))} />
        <FormField id="event-year" label="Or year" type="number" min="1000" max="9999" value={event.occurred_year} onChange={(eventObject) => setEvent((current) => ({ ...current, occurred_year: eventObject.target.value, occurred_on: '' }))} />
        <label className="block text-sm font-semibold text-forest">Event photograph (optional)<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(eventObject) => setEventFile(eventObject.target.files?.[0] ?? null)} className="mt-2 block min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 py-2 text-xs font-normal" /></label>
        <TextAreaField id="event-description" label="Description (optional)" maxLength={5000} value={event.description} onChange={(eventObject) => setEvent((current) => ({ ...current, description: eventObject.target.value }))} className="md:col-span-2" />
        {eventFile && <><FormField id="event-photo-caption" label="Photo caption" maxLength={500} value={event.photo_caption} onChange={(eventObject) => setEvent((current) => ({ ...current, photo_caption: eventObject.target.value }))} /><FormField id="event-photo-alt" label="Photo description" required maxLength={300} value={event.photo_alt_text} onChange={(eventObject) => setEvent((current) => ({ ...current, photo_alt_text: eventObject.target.value }))} /></>}
        <label className="flex items-center gap-2 text-sm text-forest"><input type="checkbox" checked={event.is_public} onChange={(eventObject) => setEvent((current) => ({ ...current, is_public: eventObject.target.checked }))} className="accent-forest" />Publish this event</label>
        <div className="flex flex-wrap gap-3"><button disabled={busy} className="min-h-10 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-60">{editingEventId ? 'Save event' : 'Add event'}</button>{editingEventId && <button type="button" onClick={() => { setEditingEventId(''); setEvent(blankEvent); setEventFile(null) }} className="text-sm font-semibold text-forest underline">Cancel edit</button>}</div>
      </form>
      {!events.length ? <p className="mt-5 text-sm text-stone" role="status">{toolsLoading ? 'Loading Memory Journey…' : 'No life events added. The public timeline stays hidden until there are approved public events.'}</p> : <ol className="mt-5 space-y-3">{events.map((item, index) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-stone-light p-4"><div><p className="font-semibold text-forest">{item.title} <span className="ml-2 text-xs font-normal text-stone">{item.occurred_on || item.occurred_year || 'Date not provided'}</span></p>{item.description && <p className="mt-1 max-w-2xl whitespace-pre-line text-sm leading-6 text-stone">{item.description}</p>}<p className="mt-2 text-xs text-stone">{item.is_public ? 'Public' : 'Hidden'}{item.photo_path ? ' · Photograph attached' : ''}</p></div><div className="flex flex-wrap gap-3 text-sm"><button type="button" disabled={busy || index === 0} onClick={() => void moveEvent(index, -1)} className="font-semibold text-forest underline disabled:opacity-40">Move up</button><button type="button" disabled={busy || index === events.length - 1} onClick={() => void moveEvent(index, 1)} className="font-semibold text-forest underline disabled:opacity-40">Move down</button><button type="button" onClick={() => beginEditEvent(item)} className="font-semibold text-forest underline">Edit</button><ConfirmButton message={`Delete “${item.title}”?`} disabled={busy} onConfirm={() => removeEvent(item)} className="font-semibold text-red-800 underline">Delete</ConfirmButton></div></li>)}</ol>}
    </section>

    <section className="mt-6 rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
      <h2 className="font-display text-2xl text-forest">Authorized family members</h2><p className="mt-2 text-sm text-stone">Grant access to an existing EverRest account by email. Family suggestions stay private until you approve them.</p>
      <form onSubmit={addFamilyAccess} className="mt-5 flex flex-col gap-3 sm:flex-row"><input aria-label="Family member email" type="email" required value={familyEmail} onChange={(eventObject) => setFamilyEmail(eventObject.target.value)} placeholder="family@example.com" className="min-h-11 flex-1 rounded-xl border border-stone-light px-3 text-sm" /><button disabled={busy || !record.family_contributions_enabled} className="min-h-11 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-50">Grant contribution access</button></form>
      {!record.family_contributions_enabled && <p className="mt-2 text-xs text-stone">Family contributions are disabled for this memorial. Enable them in Memorial details to grant access.</p>}
      {familyAccess.length ? <ul className="mt-4 divide-y divide-stone-light">{familyAccess.map((person) => <li key={person.permission_id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span className="text-forest">{person.display_name || person.member_email} <span className="text-stone">{person.display_name ? `· ${person.member_email}` : ''}</span></span><ConfirmButton message={`Revoke contribution access for ${person.member_email}?`} disabled={busy} onConfirm={() => revokeFamily(person)} className="font-semibold text-red-800 underline">Revoke access</ConfirmButton></li>)}</ul> : <p className="mt-4 text-sm text-stone" role="status">{toolsLoading ? 'Loading family access…' : 'No family accounts have access.'}</p>}
    </section>

    <section className="mt-6 rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
      <h2 className="font-display text-2xl text-forest">Family suggestions ({contributions.length})</h2><p className="mt-2 text-sm text-stone">Review each suggestion before it becomes part of this memorial.</p>
      {!contributions.length ? <p className="mt-5 text-sm text-stone" role="status">{toolsLoading ? 'Loading family suggestions…' : 'No family suggestions have been submitted.'}</p> : <div className="mt-5 space-y-3">{contributions.map((item) => <article key={item.id} className="rounded-2xl border border-stone-light p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><strong className="text-forest">{typeLabels[item.contribution_type] || item.contribution_type}</strong><p className="mt-1 text-xs text-stone">{new Date(item.created_at).toLocaleString()} · {item.moderation_status}</p></div>{item.moderation_status === 'pending' && <div className="flex gap-2"><button type="button" disabled={busy} onClick={() => void review(item, 'approved')} className="rounded-full bg-forest px-4 py-2 text-xs font-semibold text-paper disabled:opacity-50">Approve</button><button type="button" disabled={busy} onClick={() => void review(item, 'rejected')} className="rounded-full border border-stone-light px-4 py-2 text-xs font-semibold text-forest disabled:opacity-50">Reject</button></div>}</div>{item.title && <p className="mt-3 font-semibold text-forest">{item.title}</p>}{item.content_text && <p className="mt-2 whitespace-pre-line text-sm leading-6 text-stone">{item.content_text}</p>}{item.occurred_on && <p className="mt-2 text-xs text-stone">{item.occurred_on}</p>}{item.occurred_year && <p className="mt-2 text-xs text-stone">{item.occurred_year}</p>}{contributionImageUrls[item.id] && <img src={contributionImageUrls[item.id]} alt={item.alt_text || item.caption || 'Family-submitted photograph'} className="mt-3 max-h-64 rounded-xl object-cover" />}{item.caption && <p className="mt-2 text-xs text-stone">{item.caption}</p>}</article>)}</div>}
    </section>
  </section>
}
