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
    .prepare('SELECT type, weight FROM destinations WHERE log_id = ? ORDER BY weight DESC')
    .all(logId) as { type: string; weight: number }[]

  const sourceName = `原木-${logRow.log_number}`
  const nodes: SankeyNode[] = [{ name: sourceName }]
  const links: SankeyLink[] = []

  for (const row of destRows) {
    const label = DESTINATION_LABELS[row.type] || row.type
    nodes.push({ name: label })
    links.push({
      source: sourceName,
      target: label,
      value: row.weight,
    })
  }

  if (destRows.length === 0) {
    nodes.push({ name: '未分配' })
    links.push({
      source: sourceName,
      target: '未分配',
      value: logRow.gross_weight,
    })
  }

  return { nodes, links }
}
