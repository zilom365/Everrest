import { useEffect, useState } from 'react'
import { FormField, SelectField, TextAreaField } from './AdminPrimitives.jsx'

export const emptyCemetery = {
  name: '', slug: '', description: '', country_name: '', country_code: '', city: '', region: '',
  street_address: '', postal_code: '', contact_phone: '', contact_email: '', contact_is_public: false,
  cover_image_url: '', opening_hours: '', latitude: '', longitude: '', status: 'draft',
}

function toForm(cemetery) {
  return { ...emptyCemetery, ...cemetery, latitude: cemetery?.latitude ?? '', longitude: cemetery?.longitude ?? '' }
}

function slugFromName(name) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

export default function CemeteryEditor({ cemetery, busy, onCancel, onSave }) {
  const [form, setForm] = useState(toForm(cemetery))
  const [slugEdited, setSlugEdited] = useState(Boolean(cemetery))

  useEffect(() => {
    setForm(toForm(cemetery))
    setSlugEdited(Boolean(cemetery))
  }, [cemetery])

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function submit(event) {
    event.preventDefault()
    const slug = form.slug.trim() || slugFromName(form.name)
    onSave({
      ...form,
      name: form.name.trim(),
      slug,
      country_name: form.country_name.trim() || null,
      country_code: form.country_code.trim().toUpperCase() || null,
      description: form.description.trim() || null,
      street_address: form.street_address.trim() || null,
      city: form.city.trim() || null,
      region: form.region.trim() || null,
      postal_code: form.postal_code.trim() || null,
      contact_phone: form.contact_phone.trim() || null,
      contact_email: form.contact_email.trim() || null,
      contact_is_public: Boolean(form.contact_is_public),
      cover_image_url: form.cover_image_url.trim() || null,
      opening_hours: form.opening_hours.trim() || null,
      latitude: form.latitude === '' ? null : Number(form.latitude),
      longitude: form.longitude === '' ? null : Number(form.longitude),
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-3xl bg-paper p-6 shadow-sm sm:grid-cols-2 sm:p-8">
      <div className="sm:col-span-2"><h2 className="font-display text-2xl text-forest">{cemetery ? 'Edit cemetery' : 'Add cemetery'}</h2><p className="mt-1 text-sm text-stone">Location and contact details are optional until you are ready to publish.</p></div>
      <FormField id="cem-name" label="Cemetery name" required minLength={2} maxLength={180} value={form.name} onChange={(e) => { const name = e.target.value; setForm((current) => ({ ...current, name, slug: slugEdited ? current.slug : slugFromName(name) })) }} />
      <FormField id="cem-slug" label="Public URL slug" maxLength={180} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={form.slug} onChange={(e) => { setSlugEdited(true); change('slug', e.target.value) }} placeholder="everrest-memorial-garden" />
      <TextAreaField id="cem-description" label="Description" className="sm:col-span-2" maxLength={5000} value={form.description ?? ''} onChange={(e) => change('description', e.target.value)} />
      <FormField id="cem-address" label="Street address" maxLength={240} value={form.street_address ?? ''} onChange={(e) => change('street_address', e.target.value)} />
      <FormField id="cem-city" label="City" maxLength={120} value={form.city ?? ''} onChange={(e) => change('city', e.target.value)} />
      <FormField id="cem-region" label="State / region" maxLength={120} value={form.region ?? ''} onChange={(e) => change('region', e.target.value)} />
      <FormField id="cem-postal" label="Postal code" maxLength={32} value={form.postal_code ?? ''} onChange={(e) => change('postal_code', e.target.value)} />
      <FormField id="cem-country-name" label="Country" maxLength={100} value={form.country_name ?? ''} onChange={(e) => change('country_name', e.target.value)} />
      <FormField id="cem-country-code" label="Country code (2 letters)" maxLength={2} pattern="[A-Za-z]{2}" value={form.country_code ?? ''} onChange={(e) => change('country_code', e.target.value)} placeholder="BD" />
      <FormField id="cem-phone" label="Contact phone" type="tel" maxLength={40} value={form.contact_phone ?? ''} onChange={(e) => change('contact_phone', e.target.value)} />
      <FormField id="cem-email" label="Contact email" type="email" maxLength={254} value={form.contact_email ?? ''} onChange={(e) => change('contact_email', e.target.value)} />
      <label className="flex items-center gap-3 text-sm text-stone sm:col-span-2"><input type="checkbox" checked={Boolean(form.contact_is_public)} onChange={(e) => change('contact_is_public', e.target.checked)} />Show contact details on the public cemetery page after publishing</label>
      <FormField id="cem-cover" label="Cover image URL" type="url" maxLength={1000} value={form.cover_image_url ?? ''} onChange={(e) => change('cover_image_url', e.target.value)} placeholder="https://example.com/cemetery.jpg" />
      <FormField id="cem-hours" label="Opening hours" maxLength={300} value={form.opening_hours ?? ''} onChange={(e) => change('opening_hours', e.target.value)} placeholder="Daily, 8:00 AM–6:00 PM" />
      <FormField id="cem-lat" label="Latitude" type="number" min={-90} max={90} step="any" value={form.latitude} onChange={(e) => change('latitude', e.target.value)} />
      <FormField id="cem-lon" label="Longitude" type="number" min={-180} max={180} step="any" value={form.longitude} onChange={(e) => change('longitude', e.target.value)} />
      <SelectField id="cem-status" label="Publication status" value={form.status} onChange={(e) => change('status', e.target.value)}>
        <option value="draft">Draft — private</option><option value="published">Published — public</option><option value="archived">Archived</option>
      </SelectField>
      <div className="flex items-end gap-3 sm:col-span-2"><button disabled={busy} className="min-h-11 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper disabled:opacity-50">{busy ? 'Saving…' : 'Save cemetery'}</button>{onCancel && <button type="button" disabled={busy} onClick={onCancel} className="min-h-11 rounded-full border border-stone-light px-5 py-2.5 text-sm font-semibold text-stone">Cancel</button>}</div>
    </form>
  )
}
