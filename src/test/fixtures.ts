import type { Log, SankeyData, LogMetrics, DestinationRatio } from '@/api/timber'

export const mockLogA: Log = {
  id: 1,
  log_number: 'LOG-A-001',
  gross_weight: 2000,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

export const mockLogB: Log = {
  id: 2,
  log_number: 'LOG-B-002',
  gross_weight: 1800,
  created_at: '2026-01-02T00:00:00.000Z',
  updated_at: '2026-01-02T00:00:00.000Z',
}

export const mockLogC: Log = {
  id: 3,
  log_number: 'LOG-C-003',
  gross_weight: 2500,
  created_at: '2026-01-03T00:00:00.000Z',
  updated_at: '2026-01-03T00:00:00.000Z',
}

export const mockLogs: Log[] = [mockLogA, mockLogB, mockLogC]

export function makeDest(partial: Partial<DestinationRatio> & Pick<DestinationRatio, 'type' | 'label' | 'weight' | 'percentage'>): DestinationRatio {
  return partial
}

export const mockMetricsA: LogMetrics = {
  logNumber: mockLogA.log_number,
  grossWeight: mockLogA.gross_weight,
  totalAllocated: 1500,
  remaining: 500,
  wasteRate: 11.5,
  wasteWeight: 230,
  destinations: [
    makeDest({ type: 'lumber', label: '锯材', weight: 800, percentage: 40.0 }),
    makeDest({ type: 'woodchip', label: '木片', weight: 320, percentage: 16.0 }),
    makeDest({ type: 'firewood', label: '薪材', weight: 150, percentage: 7.5 }),
    makeDest({ type: 'waste', label: '弃料', weight: 230, percentage: 11.5 }),
  ],
}

export const mockMetricsB: LogMetrics = {
  logNumber: mockLogB.log_number,
  grossWeight: mockLogB.gross_weight,
  totalAllocated: 1710,
  remaining: 90,
  wasteRate: 20.8,
  wasteWeight: 375,
  destinations: [
    makeDest({ type: 'lumber', label: '锯材', weight: 720, percentage: 40.0 }),
    makeDest({ type: 'woodchip', label: '木片', weight: 432, percentage: 24.0 }),
    makeDest({ type: 'firewood', label: '薪材', weight: 183, percentage: 10.2 }),
    makeDest({ type: 'waste', label: '弃料', weight: 375, percentage: 20.8 }),
  ],
}

export const mockSankeyA: SankeyData = {
  nodes: [
    { name: '原木 LOG-A-001 (2000 kg)' },
    { name: '锯材' },
    { name: '木片' },
    { name: '薪材' },
    { name: '弃料' },
    { name: '未分配' },
  ],
  links: [
    { source: '原木 LOG-A-001 (2000 kg)', target: '锯材', value: 800 },
    { source: '原木 LOG-A-001 (2000 kg)', target: '木片', value: 320 },
    { source: '原木 LOG-A-001 (2000 kg)', target: '薪材', value: 150 },
    { source: '原木 LOG-A-001 (2000 kg)', target: '弃料', value: 230 },
    { source: '原木 LOG-A-001 (2000 kg)', target: '未分配', value: 500 },
  ],
}

export const mockSankeyB: SankeyData = {
  nodes: [
    { name: '原木 LOG-B-002 (1800 kg)' },
    { name: '锯材' },
    { name: '木片' },
    { name: '薪材' },
    { name: '弃料' },
    { name: '未分配' },
  ],
  links: [
    { source: '原木 LOG-B-002 (1800 kg)', target: '锯材', value: 720 },
    { source: '原木 LOG-B-002 (1800 kg)', target: '木片', value: 432 },
    { source: '原木 LOG-B-002 (1800 kg)', target: '薪材', value: 183 },
    { source: '原木 LOG-B-002 (1800 kg)', target: '弃料', value: 375 },
    { source: '原木 LOG-B-002 (1800 kg)', target: '未分配', value: 90 },
  ],
}

export const expectedWasteRateDiff = 9.3

export const expectedDestDiffs = [
  { type: 'lumber', label: '锯材', pctDiff: 0.0, weightDiff: -80 },
  { type: 'woodchip', label: '木片', pctDiff: 8.0, weightDiff: 112 },
  { type: 'firewood', label: '薪材', pctDiff: 2.7, weightDiff: 33 },
  { type: 'waste', label: '弃料', pctDiff: 9.3, weightDiff: 145 },
]

export function buildTimberApiMock() {
  return {
    getLogs: vi.fn().mockResolvedValue(mockLogs),
    getLog: vi.fn().mockImplementation((id: number) => {
      const log = mockLogs.find((l) => l.id === id)
      return log ? Promise.resolve(log) : Promise.reject(new Error('Not found'))
    }),
    createLog: vi.fn().mockResolvedValue(mockLogA),
    updateLog: vi.fn().mockResolvedValue(mockLogA),
    deleteLog: vi.fn().mockResolvedValue(undefined),
    getDestinations: vi.fn().mockResolvedValue([]),
    createDestination: vi.fn().mockResolvedValue({} as any),
    updateDestination: vi.fn().mockResolvedValue({} as any),
    deleteDestination: vi.fn().mockResolvedValue(undefined),
    validate: vi.fn().mockResolvedValue({
      valid: true,
      totalWeight: 0,
      grossWeight: mockLogA.gross_weight,
      remaining: mockLogA.gross_weight,
      exceeded: false,
    }),
    getSankey: vi.fn().mockImplementation((id: number) => {
      if (id === 1) return Promise.resolve(mockSankeyA)
      if (id === 2) return Promise.resolve(mockSankeyB)
      return Promise.resolve(mockSankeyA)
    }),
    getMetrics: vi.fn().mockImplementation((id: number) => {
      if (id === 1) return Promise.resolve(mockMetricsA)
      if (id === 2) return Promise.resolve(mockMetricsB)
      return Promise.resolve(mockMetricsA)
    }),
  }
}
