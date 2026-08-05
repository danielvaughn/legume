import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { resumeSchema } from './resume'

function loadFixture(name: string) {
  const url = new URL(`../../fixtures/resume/${name}.yaml`, import.meta.url)
  return parse(readFileSync(url, 'utf-8'))
}

describe('resumeSchema fixtures', () => {
  it('accepts the minimal fixture and applies defaults', () => {
    const resume = resumeSchema.parse(loadFixture('valid/minimal'))

    expect(resume.bio.name).toBe('Alex Example')
    expect(resume.bio.post).toBeNull()
    expect(resume.bio.skills).toBeNull()
    expect(resume.jobs).toEqual([])
    expect(resume.education).toEqual([])
    expect(resume.projects).toEqual([])
    expect(resume.achievements).toEqual([])
  })

  it('accepts the complete fixture with every field populated', () => {
    const resume = resumeSchema.parse(loadFixture('valid/complete'))

    expect(resume.bio.skills).toHaveProperty('languages')
    expect(resume.jobs).toHaveLength(2)
    expect(resume.jobs[0].end_year).toBeNull() // empty YAML value = current role
    expect(resume.jobs[0].highlights[1].skills).toEqual([])
    expect(resume.education[0].major).toBe('Computer Science')
    expect(resume.projects[0].post).toBe('sideproject-story')
    expect(resume.achievements[1].post).toBeNull()
  })

  it('rejects missing required fields, naming each one', () => {
    const result = resumeSchema.safeParse(loadFixture('invalid/missing-required'))

    expect(result.success).toBe(false)
    const paths = result.error!.issues.map((i) => i.path.join('.'))
    expect(paths).toContain('bio.email')
    expect(paths).toContain('bio.phone')
    expect(paths).toContain('jobs.0.role')
    expect(paths).toContain('jobs.0.start_month')
    expect(paths).toContain('jobs.0.start_year')
  })

  it('rejects invalid dates: month out of range, end before start, half an end date', () => {
    const result = resumeSchema.safeParse(loadFixture('invalid/bad-dates'))

    expect(result.success).toBe(false)
    const issues = result.error!.issues

    expect(issues.some((i) => i.path.join('.') === 'jobs.0.start_month')).toBe(true)
    expect(
      issues.some(
        (i) =>
          i.path.join('.') === 'jobs.1.end_year' &&
          i.message === 'end date must not precede start date',
      ),
    ).toBe(true)
    expect(
      issues.some(
        (i) =>
          i.path.join('.') === 'jobs.2.end_year' &&
          i.message === 'end_month and end_year must be provided together',
      ),
    ).toBe(true)
  })

  it('rejects malformed references, emails, and URLs', () => {
    const result = resumeSchema.safeParse(loadFixture('invalid/bad-references'))

    expect(result.success).toBe(false)
    const paths = result.error!.issues.map((i) => i.path.join('.'))
    expect(paths).toContain('bio.post') // leading slash
    expect(paths).toContain('bio.email')
    expect(paths).toContain('bio.linkedin')
    expect(paths).not.toContain('jobs.0.highlights.0.post') // nested slugs are valid
  })
})

describe('date range refinement', () => {
  const job = (dates: Record<string, number | null>) => ({
    bio: loadFixture('valid/minimal').bio,
    jobs: [{ company_name: 'Co', role: 'Dev', ...dates }],
  })

  it('accepts an open-ended range', () => {
    expect(
      resumeSchema.safeParse(job({ start_month: 1, start_year: 2020 })).success,
    ).toBe(true)
  })

  it('accepts a range ending the same month it starts', () => {
    expect(
      resumeSchema.safeParse(
        job({ start_month: 6, start_year: 2020, end_month: 6, end_year: 2020 }),
      ).success,
    ).toBe(true)
  })

  it('rejects an end month earlier in the same year', () => {
    expect(
      resumeSchema.safeParse(
        job({ start_month: 6, start_year: 2020, end_month: 5, end_year: 2020 }),
      ).success,
    ).toBe(false)
  })

  it('rejects end_year without end_month', () => {
    const result = resumeSchema.safeParse(
      job({ start_month: 1, start_year: 2020, end_year: 2021 }),
    )
    expect(result.success).toBe(false)
    expect(result.error!.issues[0].path.join('.')).toBe('jobs.0.end_month')
  })

  it('rejects years outside 1900-2100', () => {
    expect(
      resumeSchema.safeParse(job({ start_month: 1, start_year: 1899 })).success,
    ).toBe(false)
    expect(
      resumeSchema.safeParse(job({ start_month: 1, start_year: 2101 })).success,
    ).toBe(false)
  })
})

describe('post reference slugs', () => {
  const withBioPost = (post: string) => ({
    ...loadFixture('valid/minimal'),
    bio: { ...loadFixture('valid/minimal').bio, post },
  })

  it.each(['acme-summary', 'folder/slug', 'a.b_c-d', '2024/review.notes'])(
    'accepts "%s"',
    (slug) => {
      expect(resumeSchema.safeParse(withBioPost(slug)).success).toBe(true)
    },
  )

  it.each(['/leading-slash', 'trailing/', 'a//b', '', 'has space', 'q?uery'])(
    'rejects "%s"',
    (slug) => {
      expect(resumeSchema.safeParse(withBioPost(slug)).success).toBe(false)
    },
  )
})
