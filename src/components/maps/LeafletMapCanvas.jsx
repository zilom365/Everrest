import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const WIDTH = 1000
const HEIGHT = 700
const STATUS_COLORS = {
  available: '#668f68', reserved: '#c98b33', occupied: '#315e50', unavailable: '#8b9295',
  current: '#2474c6', entrance: '#bd8b39',
}

function hasNumber(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
}

export function normalizedToLatLng(x, y) {
  return [HEIGHT - Number(y) * HEIGHT, Number(x) * WIDTH]
}

export function latLngToNormalized(lat, lng) {
  return { x: Math.max(0, Math.min(1, Number(lng) / WIDTH)), y: Math.max(0, Math.min(1, (HEIGHT - Number(lat)) / HEIGHT)) }
}

function popupNode(item, onSelect) {
  const container = document.createElement('div')
  const title = document.createElement('strong')
  title.textContent = item.title || item.label || 'Cemetery'
  container.appendChild(title)
  const detail = [item.address, item.city, item.region, item.country_name || item.country_code].filter(Boolean).join(', ')
  if (detail) {
    const line = document.createElement('p')
    line.textContent = detail
    line.className = 'my-1 text-sm'
    container.appendChild(line)
  }
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = 'Select cemetery'
  button.className = 'mt-2 rounded-full bg-[#173c32] px-3 py-1.5 text-xs font-semibold text-white'
  button.addEventListener('click', () => onSelect?.(item))
  container.appendChild(button)
  return container
}

function addGrid(map, bounds) {
  L.rectangle(bounds, { color: '#8ba196', weight: 2, fillColor: '#eff1e9', fillOpacity: 1 }).addTo(map)
  const grid = L.layerGroup()
  for (let x = 100; x < WIDTH; x += 100) grid.addLayer(L.polyline([[0, x], [HEIGHT, x]], { color: '#d9ded4', weight: 1, interactive: false }))
  for (let y = 100; y < HEIGHT; y += 100) grid.addLayer(L.polyline([[y, 0], [y, WIDTH]], { color: '#d9ded4', weight: 1, interactive: false }))
  grid.addTo(map)
}

export default function LeafletMapCanvas({
  kind = 'geographic', center, zoom, backgroundUrl = null, markers = [], lines = [], routePoints = [],
  selectedId = null, fitMarkers = false, onMarkerSelect, onMapClick, className = 'h-[520px]',
}) {
  const elementRef = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)
  const selectRef = useRef(onMarkerSelect)
  const clickRef = useRef(onMapClick)
  const didFitMarkersRef = useRef(false)
  selectRef.current = onMarkerSelect
  clickRef.current = onMapClick

  useEffect(() => {
    if (!elementRef.current) return undefined
    const internal = kind === 'internal'
    const bounds = L.latLngBounds([[0, 0], [HEIGHT, WIDTH]])
    const map = L.map(elementRef.current, {
      crs: internal ? L.CRS.Simple : L.CRS.EPSG3857,
      center: internal ? [HEIGHT / 2, WIDTH / 2] : (center || [20, 0]),
      zoom: zoom ?? (internal ? 0 : 2),
      minZoom: internal ? -1 : 2,
      maxZoom: internal ? 5 : 19,
      scrollWheelZoom: true,
      zoomControl: true,
    })
    if (internal) {
      map.fitBounds(bounds)
      map.setMaxBounds(bounds.pad(0.16))
      if (backgroundUrl) L.imageOverlay(backgroundUrl, bounds, { opacity: 1 }).addTo(map)
      else addGrid(map, bounds)
    } else {
      const tileUrl = import.meta.env?.VITE_MAP_TILE_URL?.trim() || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
      L.tileLayer(tileUrl, {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(map)
    }
    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    map.on('click', (event) => {
      if (internal) clickRef.current?.(latLngToNormalized(event.latlng.lat, event.latlng.lng))
    })
    return () => {
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
    // Map setup is one-time; data updates are rendered by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, backgroundUrl])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer) return
    layer.clearLayers()
    const internal = kind === 'internal'

    for (const line of lines) {
      let points
      if (line.feature_type === 'walkway') {
        const start = markers.find((marker) => marker.id === line.from_node_id)
        const end = markers.find((marker) => marker.id === line.to_node_id)
        if (!start || !end) continue
        points = [normalizedToLatLng(start.position_x, start.position_y), normalizedToLatLng(end.position_x, end.position_y)]
      } else points = line.points
      if (points?.length > 1) L.polyline(points, { color: '#7f9b89', weight: 5, opacity: 0.75, lineCap: 'round', interactive: false }).addTo(layer)
    }

    if (routePoints.length > 1) {
      const points = routePoints.map((point) => normalizedToLatLng(point.position_x, point.position_y))
      L.polyline(points, { color: '#173c32', weight: 8, opacity: 0.95, lineCap: 'round', interactive: false }).addTo(layer)
      L.polyline(points, { color: '#e4c883', weight: 2, opacity: 1, lineCap: 'round', interactive: false }).addTo(layer)
    }

    for (const item of markers) {
      if (item.hideMarker) continue
      if (internal && (!hasNumber(item.position_x) || !hasNumber(item.position_y))) continue
      if (!internal && (!hasNumber(item.latitude) || !hasNumber(item.longitude))) continue
      const point = internal ? normalizedToLatLng(item.position_x, item.position_y) : [Number(item.latitude), Number(item.longitude)]
      if (!Number.isFinite(point[0]) || !Number.isFinite(point[1])) continue
      if (item.labelOnly) {
        L.tooltip({ permanent: true, direction: 'center', className: 'cemetery-map-label', opacity: 0.95 })
          .setLatLng(point).setContent(item.label || item.title || '').addTo(layer)
        continue
      }
      const selected = item.id === selectedId
      const color = STATUS_COLORS[item.kind === 'entrance' ? 'entrance' : (item.kind === 'current' ? 'current' : item.status)] || '#668f68'
      if (item.kind === 'plot_schematic') {
        const halfWidth = Math.max(10, Number(item.cellWidth ?? 0.08) * WIDTH / 2)
        const halfHeight = Math.max(12, Number(item.cellHeight ?? 0.065) * HEIGHT / 2)
        const tile = L.rectangle([
          [point[0] - halfHeight, point[1] - halfWidth],
          [point[0] + halfHeight, point[1] + halfWidth],
        ], {
          color: selected ? '#102c25' : color,
className: selected ? 'everrest-selected-marker' : '',
          weight: selected ? 3 : 2,
          fillColor: color,
          fillOpacity: selected ? 0.86 : 0.58,
        }).addTo(layer)
        tile.bindTooltip(item.plot_number || item.title || item.label || 'Plot', {
          permanent: true, direction: 'center', className: 'cemetery-plot-tile-label', opacity: 1,
        })
        tile.on('click', () => selectRef.current?.(item))
        continue
      }
      const marker = L.circleMarker(point, {
        radius: selected ? 11 : (item.kind === 'current' ? 9 : item.kind === 'plot_schematic' ? 6 : 7),
        color: selected ? '#102c25' : '#ffffff',
className: selected ? 'everrest-selected-marker' : '',
        weight: selected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.95,
      }).addTo(layer)
      if (item.title || item.label) marker.bindTooltip(item.title || item.label, { direction: 'top', offset: [0, -8], permanent: Boolean(item.permanentLabel) })
      marker.on('click', () => {
        selectRef.current?.(item)
        if (!internal && item.kind !== 'current') marker.bindPopup(popupNode(item, selectRef.current)).openPopup()
      })
    }

    if (!internal && fitMarkers && !didFitMarkersRef.current) {
      const validPoints = markers.filter((item) => item.kind !== 'current'
        && hasNumber(item.latitude) && hasNumber(item.longitude))
        .map((item) => [Number(item.latitude), Number(item.longitude)])
      if (validPoints.length > 1) map.fitBounds(L.latLngBounds(validPoints).pad(0.15), { maxZoom: 14 })
      else if (validPoints.length === 1) map.setView(validPoints[0], 13)
      didFitMarkersRef.current = true
    }
  }, [kind, markers, lines, routePoints, selectedId, fitMarkers])

  useEffect(() => {
    const map = mapRef.current
    if (!map || kind === 'internal' || !center) return
    map.setView(center, zoom ?? Math.max(map.getZoom(), 11), { animate: true })
  }, [kind, center?.[0], center?.[1], zoom])

  useEffect(() => {
    if (kind !== 'internal' || !selectedId || !mapRef.current) return
    const selected = markers.find((marker) => marker.id === selectedId)
    if (selected && hasNumber(selected.position_x) && hasNumber(selected.position_y)) {
      mapRef.current.panTo(normalizedToLatLng(selected.position_x, selected.position_y), { animate: true })
    }
  }, [kind, markers, selectedId])

  return <div ref={elementRef} className={`z-0 w-full rounded-2xl ${className}`} aria-label={kind === 'internal' ? 'Interactive cemetery layout map' : 'Interactive map of published cemeteries'} />
}
