import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { Resume } from '../schemas/resume'
import { findReferenceProblems, validateContent } from './validate'

const FIXTURE_CONTENT = fileURLToPath(
  new URL('../../fixtures/content', import.meta.url),
)

// A résumé referencing posts from every supported location.
function makeResume(overrides: Partial<Resume> = {}): Resume {
  return {
    bio: {
      name: 'Alex Example',
      email: 'alex@example.com',
      phone: '(555) 555-0100',
      linkedin: 'https://www.linkedin.com/in/alexexample',
      github: 'https://github.com/alexexample',
      post: null,
      skills: null,
    },
    jobs: [],
    education: [],
    projects: [],
    achievements: [],
    ...overrides,
  }
}

describe('findReferenceProblems', () => {
  const posts = { published: ['good-post', 'nested/story'], drafts: ['wip'] }

  it('returns nothing for a résumé with no references', () => {
    expect(findReferenceProblems(makeResume(), posts)).toEqual([])
  })

  it('accepts references to published posts from every section', () => {
    const resume = makeResume({
      bio: { ...makeResume().bio, post: 'good-post' },
      jobs: [
        {
          company_name: 'Co',
          company_url: null,
          role: 'Dev',
          start_month: 1,
          start_year: 2020,
          end_month: null,
          end_year: null,
          post: 'nested/story',
          highlights: [{ title: 'Did a thing', post: 'good-post', skills: [] }],
        },
      ],
      projects: [
        { project_name: 'P', project_url: null, title: 'T', post: 'good-post' },
      ],
      achievements: [{ title: 'A', post: 'nested/story' }],
    })

    expect(findReferenceProblems(resume, posts)).toEqual([])
  })

  it('reports a missing post with its résumé location', () => {
    const resume = makeResume({
      achievements: [{ title: 'A', post: 'no-such-post' }],
    })

    const problems = findReferenceProblems(resume, posts)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('achievements[0].post')
    expect(problems[0]).toContain('missing post "no-such-post"')
  })

  it('reports a reference to a draft post with publishing advice', () => {
    const resume = makeResume({
      projects: [{ project_name: 'P', project_url: null, title: 'T', post: 'wip' }],
    })

    const problems = findReferenceProblems(resume, posts)
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('projects[0].post')
    expect(problems[0]).toContain('draft post "wip"')
    expect(problems[0]).toContain('publish it or remove the reference')
  })

  it('reports every problem, not just the first', () => {
    const resume = makeResume({
      bio: { ...makeResume().bio, post: 'gone' },
      achievements: [{ title: 'A', post: 'wip' }],
    })

    expect(findReferenceProblems(resume, posts)).toHaveLength(2)
  })

  it('detects case-insensitive duplicate slugs', () => {
    const problems = findReferenceProblems(makeResume(), {
      published: ['My-Post', 'my-post'],
      drafts: [],
    })

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('duplicate post slug')
    expect(problems[0]).toContain('"My-Post" and "my-post"')
  })

  it('detects duplicates between published and draft posts', () => {
    const problems = findReferenceProblems(makeResume(), {
      published: ['story'],
      drafts: ['STORY'],
    })

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('duplicate post slug')
  })
})

describe('validateContent', () => {
  it('passes for posts whose relative links all resolve', async () => {
    await expect(
      validateContent(
        makeResume(),
        { published: ['good-post', 'nested/story'], drafts: [] },
        FIXTURE_CONTENT,
      ),
    ).resolves.toBeUndefined()
  })

  it('fails for a post with broken relative links, naming each target', async () => {
    const promise = validateContent(
      makeResume(),
      { published: ['broken-link'], drafts: [] },
      FIXTURE_CONTENT,
    )

    await expect(promise).rejects.toThrow('Invalid content references')
    await expect(promise).rejects.toThrow('../images/missing.png')
    await expect(promise).rejects.toThrow('./no-such-file.md')
    await expect(promise).rejects.toThrow(
      `resolves to ${path.join('images', 'missing.png')}`,
    )
  })

  it('checks links inside draft posts too', async () => {
    await expect(
      validateContent(
        makeResume(),
        { published: [], drafts: ['broken-link'] },
        FIXTURE_CONTENT,
      ),
    ).rejects.toThrow('broken relative link')
  })

  it('combines reference and link problems into one error', async () => {
    const resume = makeResume({
      bio: { ...makeResume().bio, post: 'no-such-post' },
    })

    const promise = validateContent(
      resume,
      { published: ['broken-link'], drafts: [] },
      FIXTURE_CONTENT,
    )

    await expect(promise).rejects.toThrow('missing post "no-such-post"')
    await expect(promise).rejects.toThrow('broken relative link')
  })

  it('validates the real starter content shipped with the template', async () => {
    // Guards the template's own content/ directory: the starter résumé must
    // reference only starter posts that exist.
    const { readFileSync } = await import('node:fs')
    const { parse } = await import('yaml')
    const { resumeSchema } = await import('../schemas/resume')

    const starterUrl = new URL('../../content/resume.yaml', import.meta.url)
    const starter = resumeSchema.parse(parse(readFileSync(starterUrl, 'utf-8')))

    await expect(
      validateContent(starter, {
        published: [
          'bio',
          'acme-summary',
          'acme-search',
          'fieldnotes',
          'first-conference-talk',
        ],
        drafts: ['draft-example'],
      }),
    ).resolves.toBeUndefined()
  })
})
