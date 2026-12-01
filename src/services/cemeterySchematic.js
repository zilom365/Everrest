const compareText = (left, right) => String(left ?? '').localeCompare(String(right ?? ''), undefined, { numeric: true, sensitivity: 'base' })

/**
 * Create temporary, normalized map positions from the cemetery's real hierarchy.
 * These coordinates are for a labeled schematic only and must never be persisted
 * or used to calculate visitor routes.
 */
export function buildCemeterySchematic({ sections = [], rows = [], plots = [] }) {
  const orderedSections = [...sections].sort((a, b) => compareText(a.code || a.name, b.code || b.name))
  const positionedPlots = new Map()
  const labels = []
  const sectionCount = orderedSections.length

  orderedSections.forEach((section, sectionIndex) => {
    const sectionRows = rows.filter((row) => row.section_id === section.id)
      .sort((a, b) => compareText(a.label, b.label))
    const sectionCenterX = (sectionIndex + 0.5) / Math.max(sectionCount, 1)
    labels.push({
      id: `schematic-section-${section.id}`,
      label: section.name || section.code || 'Section',
      kind: 'schematic_label',
      position_x: sectionCenterX,
      position_y: 0.08,
      labelOnly: true,
    })

    sectionRows.forEach((row, rowIndex) => {
      const rowY = sectionRows.length === 1 ? 0.5 : 0.2 + (rowIndex / (sectionRows.length - 1)) * 0.62
      const sectionWidth = 0.84 / Math.max(sectionCount, 1)
      const rowPlots = plots.filter((plot) => plot.row_id === row.id && plot.archived_at == null)
        .sort((a, b) => compareText(a.plot_number, b.plot_number))
      labels.push({
        id: `schematic-row-${row.id}`,
        label: row.label || 'Row',
        kind: 'schematic_label',
        position_x: Math.max(0.035, sectionIndex / Math.max(sectionCount, 1) + 0.015),
        position_y: rowY,
        labelOnly: true,
      })

      rowPlots.forEach((plot, plotIndex) => {
        const position_x = sectionCenterX + ((plotIndex + 0.5) / Math.max(rowPlots.length, 1) - 0.5) * sectionWidth
        positionedPlots.set(plot.id, {
          position_x: Math.max(0.04, Math.min(0.96, position_x)),
          position_y: rowY,
          cellWidth: Math.min(0.24, (sectionWidth / Math.max(rowPlots.length, 1)) * 0.78),
          cellHeight: Math.min(0.075, sectionRows.length > 1 ? 0.065 : 0.075),
        })
      })
    })
  })

  return { positionedPlots, labels }
}
