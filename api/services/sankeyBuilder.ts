import db from '../db.js'

export interface SankeyNode {
  name: string
}

export interface SankeyLink {
  source: string
  target: string
  value: number
}

export interface SankeyData {
  nodes: SankeyNode[]
  links: SankeyLink[]
}

const DESTINATION_LABELS: Record<string, string> = {
  lumber: '锯材',
  woodchip: '木片',
  firewood: '薪材',
  waste: '弃料',
}

export function buildSankeyData(logId: number): SankeyData | null {
  const logRow = db
    .prepare('SELECT log_number, gross_weight FROM logs WHERE id = ?')
    .get(logId) as { log_number: string; gross_weight: number } | undefined

  if (!logRow) {
    return null
  }

  const destRows = db
    .prepare('SELECT type, weight FROM destinations WHERE log_id = ?')
    .all(logId) as { type: string; weight: number }[]

  const mergedByType: Record<string, number> = {}
  for (const row of destRows) {
    mergedByType[row.type] = (mergedByType[row.type] || 0) + row.weight
  }

  let totalAllocated = 0
  for (const type in mergedByType) {
    totalAllocated += mergedByType[type]
  }

  const remaining = logRow.gross_weight - totalAllocated
  if (remaining > 0.001) {
    mergedByType['__unallocated__'] = remaining
  }

  const sourceName = `原木-${logRow.log_number}`
  const nodes: SankeyNode[] = [{ name: sourceName }]
  const links: SankeyLink[] = []

  const sortedTypes = Object.keys(mergedByType).sort(
    (a, b) => mergedByType[b] - mergedByType[a],
  )

  for (const type of sortedTypes) {
    const label =
      type === '__unallocated__'
        ? '未分配'
        : DESTINATION_LABELS[type] || type
    nodes.push({ name: label })
    links.push({
      source: sourceName,
      target: label,
      value: mergedByType[type],
    })
  }

  return { nodes, links }
}
