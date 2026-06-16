import db from '../db.js'

export interface DestinationRatio {
  type: string
  label: string
  weight: number
  percentage: number
}

export interface LogMetrics {
  logNumber: string
  grossWeight: number
  totalAllocated: number
  remaining: number
  wasteRate: number
  wasteWeight: number
  destinations: DestinationRatio[]
}

const DESTINATION_LABELS: Record<string, string> = {
  lumber: '锯材',
  woodchip: '木片',
  firewood: '薪材',
  waste: '弃料',
}

export function calculateLogMetrics(logId: number): LogMetrics | null {
  const logRow = db
    .prepare('SELECT log_number, gross_weight FROM logs WHERE id = ?')
    .get(logId) as { log_number: string; gross_weight: number } | undefined

  if (!logRow) {
    return null
  }

  const destRows = db
    .prepare('SELECT type, weight FROM destinations WHERE log_id = ?')
    .all(logId) as { type: string; weight: number }[]

  const grossWeight = logRow.gross_weight

  const mergedByType: Record<string, number> = {}
  for (const row of destRows) {
    mergedByType[row.type] = (mergedByType[row.type] || 0) + row.weight
  }

  let totalAllocated = 0
  let wasteWeight = 0
  for (const type in mergedByType) {
    totalAllocated += mergedByType[type]
    if (type === 'waste') {
      wasteWeight += mergedByType[type]
    }
  }

  const sortedTypes = Object.keys(mergedByType).sort(
    (a, b) => mergedByType[b] - mergedByType[a],
  )

  const destinations: DestinationRatio[] = sortedTypes.map((type) => {
    const weight = mergedByType[type]
    const percentage = grossWeight > 0 ? (weight / grossWeight) * 100 : 0
    return {
      type,
      label: DESTINATION_LABELS[type] || type,
      weight,
      percentage: Math.round(percentage * 10) / 10,
    }
  })

  const remaining = grossWeight - totalAllocated
  const wasteRate = grossWeight > 0 ? Math.round((wasteWeight / grossWeight) * 1000) / 10 : 0

  return {
    logNumber: logRow.log_number,
    grossWeight,
    totalAllocated,
    remaining,
    wasteRate,
    wasteWeight,
    destinations,
  }
}
