import { describe, it, expect } from 'vitest'
import {
  round1,
  computeCompareDiff,
  computeRowOpacity,
  shouldDimLink,
  diffColor,
  formatDiff,
  isHighlightable,
  HIGHLIGHTABLE_TYPES,
} from '@/utils/compareUtils'
import {
  mockMetricsA,
  mockMetricsB,
  expectedWasteRateDiff,
  expectedDestDiffs,
} from './fixtures'

describe('round1', () => {
  it('保留一位小数，向上四舍五入', () => {
    expect(round1(9.26)).toBe(9.3)
    expect(round1(2.718)).toBe(2.7)
  })
  it('负数正确', () => {
    expect(round1(-1.55)).toBe(-1.5)
    expect(round1(-1.56)).toBe(-1.6)
  })
  it('整数保持一位 0', () => {
    expect(round1(8)).toBe(8.0)
    expect(String(round1(8))).toBe('8')
  })
})

describe('computeCompareDiff (差值 = B - A，保留一位小数)', () => {
  const diff = computeCompareDiff(mockMetricsA, mockMetricsB)

  it('弃料率差值 = B.wasteRate - A.wasteRate，保留一位小数', () => {
    expect(diff.wasteRateDiff).toBe(expectedWasteRateDiff)
    expect(diff.wasteRateDiff).toBe(round1(mockMetricsB.wasteRate - mockMetricsA.wasteRate))
  })

  it('所有去向类型均被覆盖', () => {
    const typeSet = new Set(diff.destDiffs.map((d) => d.type))
    expect(typeSet.has('lumber')).toBe(true)
    expect(typeSet.has('woodchip')).toBe(true)
    expect(typeSet.has('firewood')).toBe(true)
    expect(typeSet.has('waste')).toBe(true)
  })

  it('每个去向占比差值 = B.percentage - A.percentage，保留一位小数', () => {
    expectedDestDiffs.forEach((expected) => {
      const actual = diff.destDiffs.find((d) => d.type === expected.type)
      expect(actual).toBeDefined()
      expect(actual!.label).toBe(expected.label)
      expect(actual!.pctDiff).toBe(expected.pctDiff)
    })
  })

  it('每个去向重量差值 = B.weight - A.weight，保留一位小数', () => {
    expectedDestDiffs.forEach((expected) => {
      const actual = diff.destDiffs.find((d) => d.type === expected.type)
      expect(actual!.weightDiff).toBe(expected.weightDiff)
    })
  })

  it('锯材占比相同：差值为 0.0', () => {
    const lumber = diff.destDiffs.find((d) => d.type === 'lumber')!
    expect(lumber.pctDiff).toBe(0.0)
  })

  it('当 A 有、B 没有的类型，差值按 B=0 计算', () => {
    const aOnly = { ...mockMetricsA, destinations: [{ type: 'special', label: '特材', weight: 100, percentage: 5.0 }] }
    const bEmpty = { ...mockMetricsB, destinations: [] }
    const d = computeCompareDiff(aOnly, bEmpty)
    const special = d.destDiffs.find((x) => x.type === 'special')!
    expect(special.pctDiff).toBe(-5.0)
    expect(special.weightDiff).toBe(-100.0)
  })
})

describe('高亮计算', () => {
  it('HIGHLIGHTABLE_TYPES 覆盖五大去向', () => {
    expect(HIGHLIGHTABLE_TYPES).toEqual(
      expect.arrayContaining(['锯材', '木片', '薪材', '弃料', '未分配'])
    )
  })

  it('isHighlightable 只对五大去向返回 true', () => {
    expect(isHighlightable('锯材')).toBe(true)
    expect(isHighlightable('未分配')).toBe(true)
    expect(isHighlightable('锯材123')).toBe(false)
    expect(isHighlightable('原木 X (1000 kg)')).toBe(false)
  })

  describe('computeRowOpacity', () => {
    it('无高亮时全部为 1', () => {
      expect(computeRowOpacity('锯材', null)).toBe(1)
      expect(computeRowOpacity('弃料', null)).toBe(1)
    })
    it('选中目标不透明，其他去向降到 0.35', () => {
      expect(computeRowOpacity('锯材', '锯材')).toBe(1)
      expect(computeRowOpacity('弃料', '锯材')).toBe(0.35)
      expect(computeRowOpacity('未分配', '锯材')).toBe(0.35)
    })
    it('非高亮类型（如原木名）不受影响', () => {
      expect(computeRowOpacity('原木 A', '锯材')).toBe(1)
    })
  })

  describe('shouldDimLink', () => {
    it('无高亮时不暗化', () => {
      expect(shouldDimLink('锯材', null, '原木 A')).toBe(false)
    })
    it('目标匹配高亮时不暗化', () => {
      expect(shouldDimLink('锯材', '锯材', '原木 A')).toBe(false)
    })
    it('目标不匹配时暗化', () => {
      expect(shouldDimLink('弃料', '锯材', '原木 A')).toBe(true)
    })
    it('目标是原木节点时不暗化（原木门自身）', () => {
      expect(shouldDimLink('原木 A', '锯材', '原木 A')).toBe(false)
    })
  })
})

describe('diffColor 与 formatDiff', () => {
  it('diffColor 正负零', () => {
    expect(diffColor(1.1)).toBe('pos')
    expect(diffColor(-2)).toBe('neg')
    expect(diffColor(0)).toBe('zero')
  })
  it('formatDiff 加正负号并保留一位小数', () => {
    expect(formatDiff(9.3, '%')).toBe('+9.3%')
    expect(formatDiff(-1.5, ' kg')).toBe('-1.5 kg')
    expect(formatDiff(0)).toBe('0.0')
  })
})
