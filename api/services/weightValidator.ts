import db from '../db.js'

export interface ValidationResult {
  valid: boolean
  totalWeight: number
  grossWeight: number
  remaining: number
  exceeded: boolean
}

export function validateWeightConservation(
  logId: number,
  excludeDestId?: number,
): ValidationResult {
  const logRow = db.prepare('SELECT gross_weight FROM logs WHERE id = ?').get(logId) as { gross_weight: number } | undefined

  if (!logRow) {
    return {
      valid: false,
      totalWeight: 0,
      grossWeight: 0,
      remaining: 0,
      exceeded: false,
    }
  }

  const grossWeight = logRow.gross_weight

  let totalWeight: number
  if (excludeDestId !== undefined) {
    const row = db
      .prepare('SELECT COALESCE(SUM(weight), 0) as total FROM destinations WHERE log_id = ? AND id != ?')
      .get(logId, excludeDestId) as { total: number }
    totalWeight = row.total
  } else {
    const row = db
      .prepare('SELECT COALESCE(SUM(weight), 0) as total FROM destinations WHERE log_id = ?')
      .get(logId) as { total: number }
    totalWeight = row.total
  }

  const remaining = grossWeight - totalWeight
  const exceeded = totalWeight > grossWeight + 0.001

  return {
    valid: !exceeded,
    totalWeight,
    grossWeight,
    remaining,
    exceeded,
  }
}

export function validateAddDestination(
  logId: number,
  weight: number,
): ValidationResult {
  const current = validateWeightConservation(logId)
  const newTotal = current.totalWeight + weight
  const exceeded = newTotal > current.grossWeight + 0.001

  return {
    valid: !exceeded,
    totalWeight: newTotal,
    grossWeight: current.grossWeight,
    remaining: current.grossWeight - newTotal,
    exceeded,
  }
}
