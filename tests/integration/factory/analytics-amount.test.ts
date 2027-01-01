import { describe, expect, it } from 'vitest'
import {
  amount,
  summaryAmount,
} from '@/app/projects/software-factory/AnalyticsDatasetChart'

describe('Factory analytics amounts', () => {
  it('reads a mean or change in tokens as whole tokens in the summary', () => {
    expect(summaryAmount(2266912.84, 'tokens')).toBe('2,266,913 tokens')
    expect(summaryAmount(-245744.93, 'tokens')).toBe('−245,745 tokens')
  })

  it('keeps two decimals for costs in the summary and for exact values', () => {
    expect(summaryAmount(12.345, 'USD')).toBe('12.35 USD')
    expect(amount(2266912.84, 'tokens')).toBe('2,266,912.84 tokens')
  })
})
