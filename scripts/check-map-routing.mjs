import assert from 'node:assert/strict'
import { findSavedWalkwayRoute } from '../src/services/graveRouteService.js'

const nodes = [
  { id: 'entrance', feature_type: 'entrance', position_x: 0.05, position_y: 0.1 },
  { id: 'junction-a', feature_type: 'navigation_node', position_x: 0.5, position_y: 0.4 },
  { id: 'junction-b', feature_type: 'navigation_node', position_x: 0.5, position_y: 0.8 },
  { id: 'plot-node', feature_type: 'navigation_node', plot_id: 'plot-1', position_x: 0.8, position_y: 0.8 },
  { id: 'unconnected-plot', feature_type: 'navigation_node', plot_id: 'plot-2', position_x: 0.95, position_y: 0.95 },
  { id: 'unplaced-plot', feature_type: 'navigation_node', plot_id: 'plot-3', position_x: null, position_y: null },
]
const walkways = [
  { id: 'edge-1', feature_type: 'walkway', from_node_id: 'entrance', to_node_id: 'junction-a' },
  { id: 'edge-2', feature_type: 'walkway', from_node_id: 'junction-a', to_node_id: 'plot-node' },
  { id: 'edge-3', feature_type: 'walkway', from_node_id: 'entrance', to_node_id: 'junction-b' },
  { id: 'edge-4', feature_type: 'walkway', from_node_id: 'junction-b', to_node_id: 'plot-node' },
  { id: 'fake-edge', feature_type: 'walkway', from_node_id: 'missing-node', to_node_id: 'plot-node' },
]

const path = findSavedWalkwayRoute([...nodes, ...walkways], 'plot-1')
assert.deepEqual(path?.map(({ id }) => id), ['entrance', 'junction-a', 'plot-node'])
assert.equal(findSavedWalkwayRoute([...nodes, ...walkways], 'plot-2'), null)
assert.equal(findSavedWalkwayRoute([...nodes, ...walkways], 'plot-3'), null)
assert.equal(findSavedWalkwayRoute(walkways, 'plot-1'), null)

console.log('Saved walkway routing checks passed: shortest configured path chosen; disconnected targets return no route.')
