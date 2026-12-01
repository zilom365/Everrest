function distance(a, b) {
  const dx = (Number(a.position_x) - Number(b.position_x)) * 1000
  const dy = (Number(a.position_y) - Number(b.position_y)) * 700
  return Math.hypot(dx, dy)
}

function hasPosition(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
}

/** Dijkstra route over administrator-saved walkway connections only. */
export function findSavedWalkwayRoute(features, plotId) {
  const nodes = features.filter((item) => ['entrance', 'navigation_node'].includes(item.feature_type)
    && hasPosition(item.position_x) && hasPosition(item.position_y))
  const start = nodes.find((node) => node.feature_type === 'entrance')
  const destination = nodes.find((node) => node.feature_type === 'navigation_node' && node.plot_id === plotId)
  if (!start || !destination) return null
  if (start.id === destination.id) return [start]

  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const graph = new Map(nodes.map((node) => [node.id, []]))
  for (const walkway of features.filter((item) => item.feature_type === 'walkway')) {
    const from = nodeById.get(walkway.from_node_id)
    const to = nodeById.get(walkway.to_node_id)
    if (!from || !to) continue
    const weight = distance(from, to)
    graph.get(from.id).push({ id: to.id, weight })
    graph.get(to.id).push({ id: from.id, weight })
  }

  const distances = new Map(nodes.map((node) => [node.id, Number.POSITIVE_INFINITY]))
  const previous = new Map()
  const remaining = new Set(nodes.map((node) => node.id))
  distances.set(start.id, 0)

  while (remaining.size) {
    let currentId = null
    let currentDistance = Number.POSITIVE_INFINITY
    for (const id of remaining) {
      const candidate = distances.get(id)
      if (candidate < currentDistance) {
        currentDistance = candidate
        currentId = id
      }
    }
    if (currentId === null || currentId === destination.id) break
    remaining.delete(currentId)
    for (const edge of graph.get(currentId) ?? []) {
      if (!remaining.has(edge.id)) continue
      const alternative = currentDistance + edge.weight
      if (alternative < distances.get(edge.id)) {
        distances.set(edge.id, alternative)
        previous.set(edge.id, currentId)
      }
    }
  }

  if (!Number.isFinite(distances.get(destination.id))) return null
  const path = []
  for (let nodeId = destination.id; nodeId; nodeId = previous.get(nodeId)) {
    path.unshift(nodeById.get(nodeId))
    if (nodeId === start.id) break
  }
  return path[0]?.id === start.id ? path : null
}
