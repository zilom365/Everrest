import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminHeader, AdminMessage, ConfirmButton, EmptyState, FormField, SelectField } from '../../components/admin/AdminPrimitives.jsx'
import LeafletMapCanvas from '../../components/maps/LeafletMapCanvas.jsx'
import {
  deleteAdminMapFeature, getAdminMapLayout, listAdminCemeteries, listAdminMapFeatures,
  listAdminPlots, listAdminRows, listAdminSections, saveAdminMapFeature,
  saveAdminMapLayout, savePlot, updateCemeteryMapCoordinates, uploadCemeteryLayoutImage,
} from '../../services/adminCemeteryService.js'
import { getPublicLayoutImageUrl } from '../../services/cemeteryService.js'
import { buildCemeterySchematic } from '../../services/cemeterySchematic.js'

const toolLabels = {
  section_label: 'Section label', row_label: 'Row label', entrance: 'Main entrance',
  navigation_node: 'Walkway junction', landmark: 'Landmark', plot_position: 'Burial plot position',
}

export default function AdminMapEditorPage() {
  const [cemeteries, setCemeteries] = useState([])
  const [sections, setSections] = useState([])
  const [rows, setRows] = useState([])
  const [plots, setPlots] = useState([])
  const [cemeteryId, setCemeteryId] = useState('')
  const [layout, setLayout] = useState(null)
  const [mapFeatures, setMapFeatures] = useState([])
  const [backgroundUrl, setBackgroundUrl] = useState(null)
  const [cemeteryCoords, setCemeteryCoords] = useState({ latitude: '', longitude: '' })
  const [tool, setTool] = useState('section_label')
  const [sectionId, setSectionId] = useState('')
  const [rowId, setRowId] = useState('')
  const [plotId, setPlotId] = useState('')
  const [featureLabel, setFeatureLabel] = useState('')
  const [pendingPosition, setPendingPosition] = useState(null)
  const [fromNodeId, setFromNodeId] = useState('')
  const [toNodeId, setToNodeId] = useState('')
  const [walkwayLabel, setWalkwayLabel] = useState('Path')
  const [previewMode, setPreviewMode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([listAdminCemeteries(), listAdminSections(), listAdminRows(), listAdminPlots()])
      .then(([cemeteryData, sectionData, rowData, plotData]) => {
        if (cancelled) return
        setCemeteries(cemeteryData); setSections(sectionData); setRows(rowData); setPlots(plotData)
        setCemeteryId((current) => current || cemeteryData[0]?.id || '')
      })
      .catch((loadError) => { if (!cancelled) setError(loadError.message || 'Could not load cemetery records.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  async function refreshMap(selectedId = cemeteryId) {
    if (!selectedId) return
    setError('')
    try {
      const [layoutData, features] = await Promise.all([getAdminMapLayout(selectedId), listAdminMapFeatures(selectedId)])
      const cemetery = cemeteries.find((item) => item.id === selectedId)
      const nextLayout = layoutData ?? {
        id: null, cemetery_id: selectedId, background_image_path: null,
        entrance_latitude: '', entrance_longitude: '', entrance_label: 'Main Gate',
      }
      setLayout(nextLayout)
      setMapFeatures(features)
      setCemeteryCoords({ latitude: cemetery?.latitude ?? '', longitude: cemetery?.longitude ?? '' })
      setBackgroundUrl(nextLayout.background_image_path ? await getPublicLayoutImageUrl(nextLayout.background_image_path) : null)
      setPendingPosition(null)
    } catch (loadError) { setError(loadError.message || 'Could not load this cemetery map.') }
  }

  useEffect(() => {
    if (!cemeteryId || !cemeteries.length) return
    void refreshMap(cemeteryId)
    // refreshMap reads the current cemetery list after it is loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cemeteryId, cemeteries.length])

  const selectedCemetery = cemeteries.find((item) => item.id === cemeteryId)
  const sectionOptions = sections.filter((item) => item.cemetery_id === cemeteryId)
  const rowOptions = rows.filter((item) => sectionOptions.some((section) => section.id === item.section_id))
  const plotOptions = plots.filter((plot) => rowOptions.some((row) => row.id === plot.row_id) && plot.archived_at == null)
  const schematic = useMemo(() => buildCemeterySchematic({ sections: sectionOptions, rows: rowOptions, plots: plotOptions }), [sectionOptions, rowOptions, plotOptions])
  const mapMarkers = useMemo(() => [
    ...mapFeatures.filter((item) => item.feature_type !== 'walkway').map((item) => ({
      ...item, kind: item.feature_type, title: item.label,
      hideMarker: item.feature_type === 'navigation_node' && Boolean(item.plot_id),
    })),
    ...plotOptions.map((plot) => {
      const hasSavedPosition = plot.map_x != null && plot.map_y != null
      const position = hasSavedPosition ? { ...schematic.positionedPlots.get(plot.id), position_x: plot.map_x, position_y: plot.map_y } : (!backgroundUrl ? schematic.positionedPlots.get(plot.id) : null)
      return position ? {
        ...plot, id: plot.id, ...position,
        kind: backgroundUrl ? 'plot' : 'plot_schematic',
        title: `Plot ${plot.plot_number} · ${plot.status}${hasSavedPosition ? '' : ' · schematic'}`,
        permanentLabel: false,
      } : null
    }).filter(Boolean),
    ...(!backgroundUrl ? schematic.labels : []),
  ], [mapFeatures, plotOptions, backgroundUrl, schematic])
  const walkwayFeatures = mapFeatures.filter((item) => item.feature_type === 'walkway')
  const routeNodes = mapFeatures.filter((item) => ['entrance', 'navigation_node'].includes(item.feature_type))

  function handleMapClick(point) {
    if (!previewMode) setPendingPosition(point)
  }

  async function saveSettings(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      const latitude = layout.entrance_latitude === '' ? null : Number(layout.entrance_latitude)
      const longitude = layout.entrance_longitude === '' ? null : Number(layout.entrance_longitude)
      if ((latitude === null) !== (longitude === null)) throw new Error('Enter both entrance latitude and longitude, or leave both empty.')
      const mapLatitude = cemeteryCoords.latitude === '' ? null : Number(cemeteryCoords.latitude)
      const mapLongitude = cemeteryCoords.longitude === '' ? null : Number(cemeteryCoords.longitude)
      if ((mapLatitude === null) !== (mapLongitude === null)) throw new Error('Enter both cemetery latitude and longitude, or leave both empty.')
      await updateCemeteryMapCoordinates(cemeteryId, mapLatitude, mapLongitude)
      const saved = await saveAdminMapLayout({
        cemetery_id: cemeteryId,
        background_image_path: layout.background_image_path || null,
        entrance_latitude: latitude,
        entrance_longitude: longitude,
        entrance_label: layout.entrance_label?.trim() || 'Main Gate',
      }, layout.id || undefined)
      setLayout(saved)
      setCemeteries((current) => current.map((item) => item.id === cemeteryId ? { ...item, latitude: mapLatitude, longitude: mapLongitude } : item))
      setNotice('Map settings saved to Supabase. Public visitors only receive the map after this cemetery is published.')
    } catch (saveError) { setError(saveError.message || 'Could not save map settings.') }
    finally { setBusy(false) }
  }

  async function handleImageUpload(event) {
    const file = event.target.files?.[0]
    if (!file || !cemeteryId) return
    setBusy(true); setError(''); setNotice('')
    try {
      const path = await uploadCemeteryLayoutImage(cemeteryId, file)
      const url = await getPublicLayoutImageUrl(path)
      setLayout((current) => ({ ...current, background_image_path: path }))
      setBackgroundUrl(url)
      setNotice('Plan image uploaded privately. Save map settings to attach it to this cemetery layout.')
    } catch (uploadError) { setError(uploadError.message || 'Could not upload this site plan.') }
    finally { setBusy(false); event.target.value = '' }
  }

  async function savePlacedFeature(event) {
    event.preventDefault()
    if (!pendingPosition) { setError('Click the internal map to choose a position first.'); return }
    if (tool === 'plot_position' && !plotId) { setError('Choose a plot to position.'); return }
    if (tool === 'section_label' && !sectionId) { setError('Choose a section to place.'); return }
    if (tool === 'row_label' && !rowId) { setError('Choose a row to place.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      if (tool === 'plot_position') {
        const plot = plotOptions.find((item) => item.id === plotId)
        await savePlot({ map_x: pendingPosition.x, map_y: pendingPosition.y }, plotId)
        const existingNode = mapFeatures.find((item) => item.plot_id === plotId && item.feature_type === 'navigation_node')
        await saveAdminMapFeature({
          cemetery_id: cemeteryId, feature_type: 'navigation_node', plot_id: plotId,
          label: `Plot ${plot?.plot_number ?? ''}`, position_x: pendingPosition.x, position_y: pendingPosition.y,
        }, existingNode?.id)
        setNotice(`Plot ${plot?.plot_number ?? ''} position saved.`)
      } else {
        let match = null
        if (tool === 'section_label') match = mapFeatures.find((item) => item.feature_type === tool && item.section_id === sectionId)
        else if (tool === 'row_label') match = mapFeatures.find((item) => item.feature_type === tool && item.row_id === rowId)
        else if (tool === 'entrance') match = mapFeatures.find((item) => item.feature_type === 'entrance')
        const section = sections.find((item) => item.id === sectionId)
        const row = rows.find((item) => item.id === rowId)
        const label = featureLabel.trim() || (tool === 'section_label' ? section?.name : tool === 'row_label' ? row?.label : tool === 'entrance' ? 'Main Gate' : tool === 'landmark' ? 'Landmark' : 'Junction')
        await saveAdminMapFeature({
          cemetery_id: cemeteryId, feature_type: tool, label,
          section_id: tool === 'section_label' ? sectionId : null,
          row_id: tool === 'row_label' ? rowId : null,
          position_x: pendingPosition.x, position_y: pendingPosition.y,
          from_node_id: null, to_node_id: null,
        }, match?.id)
        if (tool === 'entrance') setLayout((current) => ({ ...current, entrance_label: label }))
        setNotice(`${toolLabels[tool]} saved.`)
      }
      setPendingPosition(null)
      await refreshMap(cemeteryId)
    } catch (saveError) { setError(saveError.message || 'Could not save that map position.') }
    finally { setBusy(false) }
  }

  async function saveWalkway(event) {
    event.preventDefault()
    if (!fromNodeId || !toNodeId || fromNodeId === toNodeId) { setError('Choose two different entrance or junction points.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      await saveAdminMapFeature({ cemetery_id: cemeteryId, feature_type: 'walkway', label: walkwayLabel.trim() || 'Path', from_node_id: fromNodeId, to_node_id: toNodeId, position_x: null, position_y: null })
      setFromNodeId(''); setToNodeId(''); setNotice('Walkway connection saved. It can now be used by Smart Grave Navigator.')
      await refreshMap(cemeteryId)
    } catch (saveError) { setError(saveError.message || 'Could not save this walkway connection.') }
    finally { setBusy(false) }
  }

  async function removeFeature(id) {
    setBusy(true); setError(''); setNotice('')
    try { await deleteAdminMapFeature(id); setNotice('Map feature removed.'); await refreshMap(cemeteryId) }
    catch (deleteError) { setError(deleteError.message || 'Could not remove this feature. Delete connected walkways first if this is a navigation point.') }
    finally { setBusy(false) }
  }

  if (loading) return <section className="page-shell py-16 text-center text-stone" role="status">Loading map editor…</section>

  return (
    <section className="page-shell py-10 sm:py-14">
      <AdminHeader title="Cemetery map editor" description="Set real geographic coordinates, upload a site plan, position saved plots, place map labels, and connect the walkways your visitors may follow." action={selectedCemetery?.status === 'published' && <Link to={`/cemeteries/${cemeteryId}/map`} className="rounded-full border border-forest/20 px-4 py-2.5 text-sm font-semibold text-forest">Open public map</Link>} />
      <AdminMessage error={error} notice={notice} />
      {!cemeteries.length ? <div className="mt-6"><EmptyState>Create a cemetery first, then return here to set up its map.</EmptyState></div> : <>
        <div className="mt-6 max-w-xl"><SelectField id="map-cemetery" label="Cemetery" value={cemeteryId} onChange={(event) => { setCemeteryId(event.target.value); setSectionId(''); setRowId(''); setPlotId(''); setNotice('') }}><option value="">Choose a cemetery</option>{cemeteries.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.status}</option>)}</SelectField></div>
        {layout && selectedCemetery && <>
          <form onSubmit={saveSettings} className="mt-6 grid gap-4 rounded-3xl bg-paper p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <h2 className="font-display text-2xl text-forest sm:col-span-2 lg:col-span-4">Geographic and map settings</h2>
            <FormField id="map-lat" label="Cemetery latitude" type="number" step="any" min={-90} max={90} value={cemeteryCoords.latitude} onChange={(e) => setCemeteryCoords((c) => ({ ...c, latitude: e.target.value }))} />
            <FormField id="map-lon" label="Cemetery longitude" type="number" step="any" min={-180} max={180} value={cemeteryCoords.longitude} onChange={(e) => setCemeteryCoords((c) => ({ ...c, longitude: e.target.value }))} />
            <FormField id="entrance-lat" label="Entrance latitude (optional)" type="number" step="any" min={-90} max={90} value={layout.entrance_latitude ?? ''} onChange={(e) => setLayout((l) => ({ ...l, entrance_latitude: e.target.value }))} />
            <FormField id="entrance-lon" label="Entrance longitude (optional)" type="number" step="any" min={-180} max={180} value={layout.entrance_longitude ?? ''} onChange={(e) => setLayout((l) => ({ ...l, entrance_longitude: e.target.value }))} />
            <FormField id="entrance-label" label="Entrance name" maxLength={100} value={layout.entrance_label ?? 'Main Gate'} onChange={(e) => setLayout((l) => ({ ...l, entrance_label: e.target.value }))} />
            <label className="block text-sm font-semibold text-forest">Upload site plan image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageUpload} disabled={busy} className="mt-2 block min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 py-2 text-xs font-normal" /><span className="mt-1 block text-xs font-normal text-stone">JPG, PNG, or WebP; up to 25 MB. It stays private until the cemetery is published.</span></label>
            <div className="flex items-end gap-2 lg:col-span-2"><button disabled={busy} className="min-h-11 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-50">{busy ? 'Saving…' : 'Save map settings'}</button><button type="button" onClick={() => setPreviewMode((value) => !value)} className="min-h-11 rounded-full border border-forest/20 px-4 text-sm font-semibold text-forest">{previewMode ? 'Edit mode' : 'Preview mode'}</button></div>
            <p className="self-end text-xs leading-5 text-stone lg:col-span-2">Cemetery coordinates place the map marker. Entrance coordinates are the directions destination; if blank, the cemetery coordinates are used.</p>
          </form>

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(330px,0.8fr)]">
            <p className="rounded-2xl bg-sage-light/70 p-4 text-sm leading-6 text-stone xl:col-span-2"><strong className="text-forest">Simple setup:</strong> memorial search links visitors to the cemetery, section, row, and plot. When the plot has a map position, it is highlighted on the layout. Walkway connections are optional; add them only if you want to show an indoor walking route.</p>
            <div className="rounded-3xl bg-paper p-3 shadow-sm sm:p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl text-forest">{backgroundUrl ? 'Site plan layout' : 'Plot schematic'}</h2><span className="text-xs text-stone">{previewMode ? 'Preview mode — map is read-only' : pendingPosition ? `Selected point: ${pendingPosition.x.toFixed(3)}, ${pendingPosition.y.toFixed(3)}` : 'Click to select a normalized map position'}</span></div><LeafletMapCanvas kind="internal" backgroundUrl={backgroundUrl} markers={mapMarkers} lines={walkwayFeatures} selectedId={plotId} onMapClick={handleMapClick} className="h-[440px] sm:h-[620px]" /><p className="mt-3 rounded-xl bg-sage-light/60 p-3 text-xs leading-5 text-stone">{backgroundUrl ? <>Existing plot positions are read from the real <code>plots.map_x</code> and <code>plots.map_y</code> fields. Plots without saved positions are not guessed over an uploaded plan.</> : <><strong className="text-forest">Illustrative only:</strong> this automatic drawing lays out your saved sections, rows, and plots so you can see them. It is not a real site plan, and generated positions are not saved. Upload the cemetery’s actual plan and place plots to map their real locations.</>}</p></div>
            <aside className="space-y-4">
              <form onSubmit={savePlacedFeature} className="rounded-3xl bg-sage-light/50 p-5">
                <h2 className="font-display text-xl text-forest">Place a map feature</h2>
                <SelectField id="map-tool" label="What are you placing?" value={tool} onChange={(e) => { setTool(e.target.value); setPendingPosition(null) }}><option value="section_label">Section label</option><option value="row_label">Row label</option><option value="entrance">Main entrance</option><option value="plot_position">Burial plot position</option><option value="navigation_node">Walkway junction</option><option value="landmark">Landmark</option></SelectField>
                {tool === 'section_label' && <SelectField id="map-section" label="Section" required value={sectionId} onChange={(e) => { setSectionId(e.target.value); const item = sectionOptions.find((section) => section.id === e.target.value); setFeatureLabel(item?.name ?? '') }}><option value="">Choose section</option>{sectionOptions.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.code})</option>)}</SelectField>}
                {tool === 'row_label' && <SelectField id="map-row" label="Row" required value={rowId} onChange={(e) => { setRowId(e.target.value); const item = rowOptions.find((row) => row.id === e.target.value); setFeatureLabel(item?.label ?? '') }}><option value="">Choose row</option>{rowOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</SelectField>}
                {tool === 'plot_position' && <SelectField id="map-plot" label="Plot" required value={plotId} onChange={(e) => setPlotId(e.target.value)}><option value="">Choose plot</option>{plotOptions.map((item) => <option key={item.id} value={item.id}>{item.plot_number} · {item.status}</option>)}</SelectField>}
                {!['plot_position', 'section_label', 'row_label'].includes(tool) && <FormField id="map-feature-label" label="Label" maxLength={140} value={featureLabel} onChange={(e) => setFeatureLabel(e.target.value)} placeholder={toolLabels[tool]} />}
                <button type="submit" disabled={busy || previewMode || !pendingPosition} className="mt-4 min-h-10 rounded-full bg-forest px-4 text-sm font-semibold text-paper disabled:opacity-50">{busy ? 'Saving…' : tool === 'plot_position' ? 'Save plot position' : 'Save feature position'}</button>
              </form>

              <form onSubmit={saveWalkway} className="rounded-3xl bg-paper p-5 shadow-sm"><h2 className="font-display text-xl text-forest">Connect a walkway</h2><p className="mt-1 text-xs leading-5 text-stone">Connect two saved entrances or junctions. Add intermediate junctions to represent bends. The visitor route follows only these saved connections.</p><SelectField id="walk-from" label="From point" required value={fromNodeId} onChange={(e) => setFromNodeId(e.target.value)}><option value="">Choose point</option>{routeNodes.map((node) => <option key={node.id} value={node.id}>{node.label} · {node.feature_type}</option>)}</SelectField><SelectField id="walk-to" label="To point" required value={toNodeId} onChange={(e) => setToNodeId(e.target.value)}><option value="">Choose point</option>{routeNodes.filter((node) => node.id !== fromNodeId).map((node) => <option key={node.id} value={node.id}>{node.label} · {node.feature_type}</option>)}</SelectField><FormField id="walk-label" label="Path name" maxLength={140} value={walkwayLabel} onChange={(e) => setWalkwayLabel(e.target.value)} /><button disabled={busy || previewMode || routeNodes.length < 2} className="mt-4 min-h-10 rounded-full bg-forest px-4 text-sm font-semibold text-paper disabled:opacity-50">Save walkway connection</button></form>

              <div className="rounded-3xl bg-paper p-5 shadow-sm"><h2 className="font-display text-xl text-forest">Saved map features ({mapFeatures.length})</h2>{mapFeatures.length ? <ul className="mt-3 divide-y divide-stone-light">{mapFeatures.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2.5"><div><p className="text-sm font-semibold text-forest">{item.label}</p><p className="text-xs text-stone">{toolLabels[item.feature_type] || item.feature_type}{item.plot_id ? ` · ${plots.find((plot) => plot.id === item.plot_id)?.plot_number ?? 'plot'}` : ''}</p></div><ConfirmButton disabled={busy || previewMode} message={`Remove “${item.label}”?`} onConfirm={() => removeFeature(item.id)} className="text-xs font-semibold text-stone underline">Remove</ConfirmButton></li>)}</ul> : <EmptyState>No features yet. Choose a placement type and click the map.</EmptyState>}</div>
            </aside>
          </div>
        </>}
      </>}
    </section>
  )
}
