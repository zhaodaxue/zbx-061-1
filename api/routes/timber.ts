import { Router, type Request, type Response } from 'express'
import db from '../db.js'
import { validateWeightConservation, validateAddDestination } from '../services/weightValidator.js'
import { buildSankeyData } from '../services/sankeyBuilder.js'
import { calculateLogMetrics } from '../services/metricsCalculator.js'

const router = Router()

const VALID_DEST_TYPES = ['lumber', 'woodchip', 'firewood', 'waste']

// --- Logs CRUD ---

router.get('/logs', (req: Request, res: Response) => {
  const rows = db
    .prepare('SELECT * FROM logs ORDER BY created_at DESC')
    .all()
  res.json({ success: true, data: rows })
})

router.get('/logs/:id', (req: Request, res: Response) => {
  const { id } = req.params
  const row = db.prepare('SELECT * FROM logs WHERE id = ?').get(id)
  if (!row) {
    res.status(404).json({ success: false, error: '原木不存在' })
    return
  }
  res.json({ success: true, data: row })
})

router.post('/logs', (req: Request, res: Response) => {
  const { log_number, gross_weight } = req.body

  if (!log_number || gross_weight === undefined || gross_weight === null || gross_weight <= 0) {
    res.status(400).json({ success: false, error: '原木编号和毛重（>0）为必填' })
    return
  }

  try {
    const result = db
      .prepare('INSERT INTO logs (log_number, gross_weight) VALUES (?, ?)')
      .run(log_number, gross_weight)
    const row = db.prepare('SELECT * FROM logs WHERE id = ?').get(result.lastInsertRowid)
    res.json({ success: true, data: row })
  } catch (err: unknown) {
    if ((err as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(400).json({ success: false, error: '原木编号已存在' })
      return
    }
    throw err
  }
})

router.put('/logs/:id', (req: Request, res: Response) => {
  const { id } = req.params
  const { log_number, gross_weight } = req.body

  const existing = db.prepare('SELECT * FROM logs WHERE id = ?').get(id)
  if (!existing) {
    res.status(404).json({ success: false, error: '原木不存在' })
    return
  }

  const validation = validateWeightConservation(Number(id))
  if (gross_weight !== undefined && gross_weight < validation.totalWeight) {
    res.status(400).json({
      success: false,
      error: `毛重不能小于已分配重量 ${validation.totalWeight.toFixed(2)} kg`,
    })
    return
  }

  try {
    db.prepare(
      'UPDATE logs SET log_number = COALESCE(?, log_number), gross_weight = COALESCE(?, gross_weight), updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    ).run(log_number ?? null, gross_weight ?? null, id)
    const row = db.prepare('SELECT * FROM logs WHERE id = ?').get(id)
    res.json({ success: true, data: row })
  } catch (err: unknown) {
    if ((err as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(400).json({ success: false, error: '原木编号已存在' })
      return
    }
    throw err
  }
})

router.delete('/logs/:id', (req: Request, res: Response) => {
  const { id } = req.params
  const result = db.prepare('DELETE FROM logs WHERE id = ?').run(id)
  if (result.changes === 0) {
    res.status(404).json({ success: false, error: '原木不存在' })
    return
  }
  res.json({ success: true })
})

// --- Destinations CRUD ---

router.get('/logs/:id/destinations', (req: Request, res: Response) => {
  const { id } = req.params
  const rows = db
    .prepare('SELECT * FROM destinations WHERE log_id = ? ORDER BY created_at ASC')
    .all(id)
  res.json({ success: true, data: rows })
})

router.post('/logs/:id/destinations', (req: Request, res: Response) => {
  const { id } = req.params
  const { type, weight } = req.body

  if (!type || !VALID_DEST_TYPES.includes(type)) {
    res.status(400).json({ success: false, error: '去向类型无效' })
    return
  }
  if (weight === undefined || weight === null || weight <= 0) {
    res.status(400).json({ success: false, error: '重量必须大于 0' })
    return
  }

  const logExists = db.prepare('SELECT id FROM logs WHERE id = ?').get(id)
  if (!logExists) {
    res.status(404).json({ success: false, error: '原木不存在' })
    return
  }

  const validation = validateAddDestination(Number(id), weight)
  if (!validation.valid) {
    res.status(400).json({
      success: false,
      error: `重量超出毛重，超了 ${Math.abs(validation.remaining).toFixed(2)} kg`,
      validation,
    })
    return
  }

  const result = db
    .prepare('INSERT INTO destinations (log_id, type, weight) VALUES (?, ?, ?)')
    .run(id, type, weight)
  const row = db.prepare('SELECT * FROM destinations WHERE id = ?').get(result.lastInsertRowid)
  res.json({ success: true, data: row, validation })
})

router.put('/destinations/:destId', (req: Request, res: Response) => {
  const { destId } = req.params
  const { type, weight } = req.body

  const existing = db.prepare('SELECT * FROM destinations WHERE id = ?').get(destId) as { id: number; log_id: number; type: string; weight: number } | undefined
  if (!existing) {
    res.status(404).json({ success: false, error: '去向记录不存在' })
    return
  }

  const newType = type ?? existing.type
  const newWeight = weight !== undefined ? weight : existing.weight

  if (!VALID_DEST_TYPES.includes(newType)) {
    res.status(400).json({ success: false, error: '去向类型无效' })
    return
  }
  if (newWeight <= 0) {
    res.status(400).json({ success: false, error: '重量必须大于 0' })
    return
  }

  const logId = existing.log_id
  const otherTotal = db
    .prepare('SELECT COALESCE(SUM(weight), 0) as total FROM destinations WHERE log_id = ? AND id != ?')
    .get(logId, destId) as { total: number }
  const newTotal = otherTotal.total + newWeight

  const logRow = db.prepare('SELECT gross_weight FROM logs WHERE id = ?').get(logId) as { gross_weight: number }
  if (newTotal > logRow.gross_weight + 0.001) {
    res.status(400).json({
      success: false,
      error: `重量超出毛重，超了 ${(newTotal - logRow.gross_weight).toFixed(2)} kg`,
    })
    return
  }

  db.prepare(
    'UPDATE destinations SET type = ?, weight = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
  ).run(newType, newWeight, destId)

  const row = db.prepare('SELECT * FROM destinations WHERE id = ?').get(destId)
  res.json({ success: true, data: row })
})

router.delete('/destinations/:destId', (req: Request, res: Response) => {
  const { destId } = req.params
  const result = db.prepare('DELETE FROM destinations WHERE id = ?').run(destId)
  if (result.changes === 0) {
    res.status(404).json({ success: false, error: '去向记录不存在' })
    return
  }
  res.json({ success: true })
})

// --- Weight validation ---

router.get('/logs/:id/validate', (req: Request, res: Response) => {
  const { id } = req.params
  const validation = validateWeightConservation(Number(id))
  if (validation.grossWeight === 0) {
    res.status(404).json({ success: false, error: '原木不存在' })
    return
  }
  res.json({ success: true, data: validation })
})

// --- Sankey data ---

router.get('/logs/:id/sankey', (req: Request, res: Response) => {
  const { id } = req.params
  const data = buildSankeyData(Number(id))
  if (!data) {
    res.status(404).json({ success: false, error: '原木不存在' })
    return
  }
  res.json({ success: true, data })
})

// --- Metrics ---

router.get('/logs/:id/metrics', (req: Request, res: Response) => {
  const { id } = req.params
  const data = calculateLogMetrics(Number(id))
  if (!data) {
    res.status(404).json({ success: false, error: '原木不存在' })
    return
  }
  res.json({ success: true, data })
})

export default router
