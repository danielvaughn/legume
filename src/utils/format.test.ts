import { describe, expect, it } from 'vitest'
import { formatDateRange } from './format'

describe('formatDateRange', () => {
  it('formats a closed range', () => {
    expect(formatDateRange(9, 2004, 5, 2008)).toBe('Sep 2004 - May 2008')
  })

  it('formats an open range as "present"', () => {
    expect(formatDateRange(3, 2021, null, null)).toBe('Mar 2021 - present')
  })

  it('formats a range within a single month', () => {
    expect(formatDateRange(6, 2020, 6, 2020)).toBe('Jun 2020 - Jun 2020')
  })

  it('handles January and December month boundaries', () => {
    expect(formatDateRange(1, 2019, 12, 2019)).toBe('Jan 2019 - Dec 2019')
  })
})
