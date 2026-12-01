import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Printer, QrCode, RefreshCw, Search, ShieldCheck, XCircle } from 'lucide-react'
import { AdminHeader, AdminMessage, EmptyState } from '../../components/admin/AdminPrimitives.jsx'
import { listAdminDeceasedRecords } from '../../services/adminMemorialService.js'
import { createMemorialQrCode, listAdminQrCodes, revokeMemorialQrCode } from '../../services/qrCodeService.js'

function svgDataUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function downloadTextFile(filename, content, type) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function downloadPng(svg, filename) {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const objectUrl = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.src = objectUrl
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 1200
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Your browser cannot export this QR image.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const png = await new Promise((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error('PNG export failed.')), 'image/png'))
    const pngUrl = URL.createObjectURL(png)
    const anchor = document.createElement('a')
    anchor.href = pngUrl
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(pngUrl), 1000)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])
}

function printQrCard(svg, name, location) {
  const printWindow = window.open('', '_blank', 'width=720,height=760')
  if (!printWindow) throw new Error('Allow pop-ups to print the QR memorial card.')
  printWindow.document.open()
  printWindow.document.write(`<!doctype html><html><head><title>EverRest QR Memorial</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:Georgia,serif;color:#183d2e;text-align:center;padding:42px}.brand{font:700 12px Arial;letter-spacing:.22em;text-transform:uppercase;color:#587760}.name{font-size:30px;margin:18px 0 8px}.location{font:14px Arial;color:#65736a}.qr{width:320px;height:320px;max-width:80vw;margin:28px auto}.hint{font:14px Arial;color:#65736a;margin-top:12px}.line{border-top:1px solid #d9e1d8;margin:30px auto;max-width:380px}</style></head><body><p class="brand">EverRest · Digital Memorial</p><h1 class="name">${escapeHtml(name)}</h1><p class="location">${escapeHtml(location || 'A life remembered')}</p><div class="qr">${svg}</div><div class="line"></div><p class="hint">Scan to visit this person's digital memorial.</p><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250))</script></body></html>`)
  printWindow.document.close()
}

export default function AdminQrCodesPage() {
  const [records, setRecords] = useState([])
  const [codes, setCodes] = useState([])
  const [recordId, setRecordId] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedQr, setSelectedQr] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const [deceasedRecords, qrCodes] = await Promise.all([listAdminDeceasedRecords(), listAdminQrCodes()])
      setRecords(deceasedRecords)
      setCodes(qrCodes)
    } catch (loadError) {
      setError(loadError.message || 'Could not load QR management data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void refresh() }, [])

  const publishedRecords = useMemo(() => records.filter((record) => record.status === 'published' && !record.archived_at), [records])
  const filteredCodes = useMemo(() => codes.filter((code) => {
    const text = [code.deceased_name, code.cemetery_name, code.section_name, code.row_label, code.plot_number].filter(Boolean).join(' ').toLowerCase()
    return (statusFilter === 'all' || code.status === statusFilter) && (!query.trim() || text.includes(query.trim().toLowerCase()))
  }), [codes, query, statusFilter])

  async function generate(event) {
    event.preventDefault()
    if (!recordId) { setError('Select a published memorial first.'); return }
    const active = codes.find((code) => code.deceased_record_id === recordId && code.is_active)
    if (active && !window.confirm('This memorial already has an active QR code. Generating a replacement will immediately revoke the old QR code. Continue?')) return
    setBusy(true); setError(''); setNotice(''); setSelectedQr(null)
    try {
      const siteUrl = import.meta.env.VITE_SITE_URL?.trim() || window.location.origin
      const result = await createMemorialQrCode(recordId, siteUrl)
      const selectedRecord = publishedRecords.find((record) => record.id === recordId)
      setSelectedQr({ id: result.id, qrUrl: result.qrUrl, svg: result.svg, deceased_name: selectedRecord?.public_name || 'Memorial' })
      setNotice('QR code created. Save or print it now; for security, the raw QR token is not stored and cannot be recovered later.')
      await refresh()
    } catch (createError) { setError(createError.message || 'Could not create the QR code.') }
    finally { setBusy(false) }
  }

  async function revoke(code) {
    if (!window.confirm(`Revoke the QR code for ${code.deceased_name}? Existing printed copies will stop opening this memorial.`)) return
    setBusy(true); setError(''); setNotice('')
    try {
      await revokeMemorialQrCode(code.id)
      if (selectedQr?.id === code.id) setSelectedQr(null)
      setNotice('QR code revoked. It can no longer open the memorial.')
      await refresh()
    } catch (revokeError) { setError(revokeError.message || 'Could not revoke the QR code.') }
    finally { setBusy(false) }
  }

  const selectedLocation = selectedQr ? codes.find((code) => code.id === selectedQr.id) : null

  return <section className="page-shell py-10 sm:py-14">
    <AdminHeader title="QR memorial codes" description="Create and manage one secure QR identity for each published memorial. Printed codes open only the matching public memorial." action={<Link to="/admin/memorials" className="rounded-full border border-forest/20 px-4 py-2.5 text-sm font-semibold text-forest">Deceased records</Link>} />
    <AdminMessage error={error} notice={notice} />

    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]">
      <form onSubmit={generate} className="rounded-3xl border border-stone-light bg-paper p-5 shadow-sm sm:p-7">
        <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-sage-light text-forest"><QrCode size={22} /></span><div><h2 className="font-display text-2xl text-forest">Generate a QR code</h2><p className="text-xs text-stone">Only published memorials are eligible.</p></div></div>
        <label className="mt-6 block text-sm font-semibold text-forest" htmlFor="qr-memorial-select">Select memorial</label>
        <select id="qr-memorial-select" value={recordId} onChange={(event) => setRecordId(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-stone-light bg-white px-3 text-sm text-forest">
          <option value="">Choose a published memorial</option>
          {publishedRecords.map((record) => <option key={record.id} value={record.id}>{record.public_name} · {record.public_slug}</option>)}
        </select>
        <button type="submit" disabled={busy || !recordId} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-50"><QrCode size={16} />{busy ? 'Generating…' : 'Generate / replace QR'}</button>
        <div className="mt-6 flex gap-3 rounded-2xl bg-sage-light/65 p-4 text-sm leading-6 text-forest"><ShieldCheck className="mt-0.5 shrink-0" size={19} /><p>The QR token is generated on the server. Only its SHA-256 hash is stored. Replacing a code immediately revokes its previous printed copies.</p></div>
      </form>

      <div className="rounded-3xl border border-stone-light bg-paper p-5 shadow-sm sm:p-7">
        <h2 className="font-display text-2xl text-forest">QR preview</h2>
        {selectedQr ? <div className="mt-4 text-center">
          <div className="mx-auto grid max-w-[300px] place-items-center rounded-2xl bg-white p-4" aria-label="Generated memorial QR code"><img src={svgDataUrl(selectedQr.svg)} alt={`QR code for ${selectedQr.deceased_name}`} className="w-full" /></div>
          <h3 className="mt-4 text-lg font-semibold text-forest">{selectedQr.deceased_name}</h3>
          <p className="mt-1 break-all text-xs text-stone">{selectedQr.qrUrl}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => downloadTextFile('everrest-memorial-qr.svg', selectedQr.svg, 'image/svg+xml')} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-forest/20 px-4 text-sm font-semibold text-forest"><Download size={15} />SVG</button>
            <button type="button" onClick={() => void downloadPng(selectedQr.svg, 'everrest-memorial-qr.png').catch((downloadError) => setError(downloadError.message))} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-forest/20 px-4 text-sm font-semibold text-forest"><Download size={15} />PNG</button>
            <button type="button" onClick={() => { try { printQrCard(selectedQr.svg, selectedQr.deceased_name, selectedLocation ? [selectedLocation.cemetery_name, selectedLocation.section_name, selectedLocation.row_label && `Row ${selectedLocation.row_label}`, selectedLocation.plot_number && `Plot ${selectedLocation.plot_number}`].filter(Boolean).join(' · ') : '') } catch (printError) { setError(printError.message) } }} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-forest px-4 text-sm font-semibold text-paper"><Printer size={15} />Print card</button>
          </div>
        </div> : <div className="mt-5 flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-light bg-ivory p-6 text-center"><QrCode size={42} className="text-sage" /><p className="mt-3 font-semibold text-forest">No QR preview selected</p><p className="mt-1 max-w-xs text-sm text-stone">Generate a code to preview, download or print its memorial card. For security, existing raw tokens cannot be recovered.</p></div>}
      </div>
    </div>

    <div className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-3xl text-forest">QR code registry</h2><p className="mt-1 text-sm text-stone">Review active and revoked codes. Token values are never displayed in this list.</p></div><button type="button" disabled={loading || busy} onClick={() => void refresh()} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-forest/20 px-4 text-sm font-semibold text-forest"><RefreshCw size={15} />Refresh</button></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_190px]"><label className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search person, cemetery or plot" className="min-h-11 w-full rounded-xl border border-stone-light bg-white pl-10 pr-3 text-sm" /></label><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="min-h-11 rounded-xl border border-stone-light bg-white px-3 text-sm"><option value="all">All statuses</option><option value="active">Active</option><option value="revoked">Revoked</option></select></div>
      {loading ? <p className="py-10 text-center text-sm text-stone" role="status">Loading QR codes…</p> : filteredCodes.length ? <div className="mt-5 overflow-x-auto rounded-2xl border border-stone-light bg-paper"><table className="w-full min-w-[820px] text-left text-sm"><thead className="border-b border-stone-light text-xs uppercase tracking-wide text-stone"><tr><th className="p-4">Memorial</th><th className="p-4">Burial location</th><th className="p-4">Status</th><th className="p-4">Created</th><th className="p-4">Action</th></tr></thead><tbody>{filteredCodes.map((code) => <tr key={code.id} className="border-b border-stone-light last:border-0"><td className="p-4"><strong className="text-forest">{code.deceased_name}</strong><span className="mt-1 block text-xs text-stone">{code.public_slug}</span></td><td className="p-4 text-stone">{[code.cemetery_name, code.section_name, code.row_label && `Row ${code.row_label}`, code.plot_number && `Plot ${code.plot_number}`].filter(Boolean).join(' · ') || 'Location unavailable'}</td><td className="p-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${code.is_active ? 'bg-sage-light text-forest' : 'bg-stone-light text-stone'}`}>{code.status}</span></td><td className="p-4 text-xs text-stone">{new Date(code.created_at).toLocaleDateString()}</td><td className="p-4">{code.is_active ? <button type="button" disabled={busy} onClick={() => void revoke(code)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 disabled:opacity-50"><XCircle size={15} />Revoke</button> : <span className="text-xs text-stone">Inactive</span>}</td></tr>)}</tbody></table></div> : <div className="mt-5"><EmptyState>{codes.length ? 'No QR codes match your search.' : 'No QR codes have been generated yet.'}</EmptyState></div>}
    </div>
  </section>
}
