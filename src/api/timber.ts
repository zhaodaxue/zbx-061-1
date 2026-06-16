const API_BASE = '/api/timber'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  const json = await res.json()
  if (!json.success) {
    throw new Error(json.error || '请求失败')
  }
  return json.data as T
}

export interface Log {
  id: number
  log_number: string
  gross_weight: number
  created_at: string
  updated_at: string
}

export interface Destination {
  id: number
  log_id: number
  type: string
  weight: number
  created_at: string
  updated_at: string
}

export interface ValidationResult {
  valid: boolean
  totalWeight: number
  grossWeight: number
  remaining: number
  exceeded: boolean
}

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

export const DEST_TYPES = [
  { value: 'lumber', label: '锯材' },
  { value: 'woodchip', label: '木片' },
  { value: 'firewood', label: '薪材' },
  { value: 'waste', label: '弃料' },
] as const

export function getDestLabel(type: string): string {
  const found = DEST_TYPES.find((d) => d.value === type)
  return found ? found.label : type
}

export const timberApi = {
  getLogs: () => request<Log[]>('/logs'),
  getLog: (id: number) => request<Log>(`/logs/${id}`),
  createLog: (data: { log_number: string; gross_weight: number }) =>
    request<Log>('/logs', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateLog: (id: number, data: Partial<{ log_number: string; gross_weight: number }>) =>
    request<Log>(`/logs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteLog: (id: number) =>
    request<void>(`/logs/${id}`, { method: 'DELETE' }),

  getDestinations: (logId: number) =>
    request<Destination[]>(`/logs/${logId}/destinations`),
  createDestination: (logId: number, data: { type: string; weight: number }) =>
    request<Destination>(`/logs/${logId}/destinations`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateDestination: (destId: number, data: { type?: string; weight?: number }) =>
    request<Destination>(`/destinations/${destId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteDestination: (destId: number) =>
    request<void>(`/destinations/${destId}`, { method: 'DELETE' }),

  validate: (logId: number) =>
    request<ValidationResult>(`/logs/${logId}/validate`),
  getSankey: (logId: number) => request<SankeyData>(`/logs/${logId}/sankey`),
  getMetrics: (logId: number) => request<LogMetrics>(`/logs/${logId}/metrics`),
}
