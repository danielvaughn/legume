import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { BUILD_TIMEOUT, buildSite } from './build-helper'

// Full `astro build` runs against the fixture publishers in
// fixtures/publishers/, selected via LEGUME_CONTENT_DIR. Each build takes a
// few seconds, so these live outside `npm test` (run with `npm run test:build`).

const outDirs: string[] = []

afterAll(() => {
  for (const dir of outDirs) rmSync(dir, { recursive: true, force: true })
})

function build(publisher: string) {
  const result = buildSite(`fixtures/publishers/${publisher}`)
  outDirs.push(result.outDir)
  return result
}

function page(outDir: string, route: string) {
  return path.join(outDir, route, 'index.html')
}

describe('building fixture publishers', () => {
  it(
    'minimal: required bio only, zero posts',
    () => {
      const { status, outDir, output } = build('minimal')

      expect(status, output).toBe(0)

      const home = readFileSync(page(outDir, ''), 'utf-8')
      expect(home).toContain('Alex Example')
      expect(home).toContain('Minimal Example')

      expect(existsSync(page(outDir, 'posts'))).toBe(true)
      expect(existsSync(path.join(outDir, 'rss.xml'))).toBe(true)
      expect(existsSync(path.join(outDir, '404.html'))).toBe(true)
    },
    BUILD_TIMEOUT,
  )

  it(
    'complete: every field, linked posts, draft, nested slug, image',
    () => {
      const { status, outDir, output } = build('complete')

      expect(status, output).toBe(0)

      // Every referenced post gets a route, as does the unreferenced one.
      for (const slug of [
        'bio',
        'current-summary',
        'shipped-a-thing',
        'sideproject-story',
        'hackathon-story',
        'notes/unlinked',
      ]) {
        expect(existsSync(page(outDir, `posts/${slug}`)), slug).toBe(true)
      }

      // The draft is excluded from the production build everywhere.
      expect(existsSync(page(outDir, 'posts/wip-draft'))).toBe(false)
      const postIndex = readFileSync(page(outDir, 'posts'), 'utf-8')
      expect(postIndex).not.toContain('wip-draft')
      const rss = readFileSync(path.join(outDir, 'rss.xml'), 'utf-8')
      expect(rss).toContain('/posts/current-summary/')
      expect(rss).not.toContain('wip-draft')

      // The home page renders every résumé section and features the one
      // curated post.
      const home = readFileSync(page(outDir, ''), 'utf-8')
      for (const text of [
        'Current Employer',
        'State University',
        'Sideproject',
        'Won a hackathon',
        'What I do at Current Employer',
      ]) {
        expect(home, text).toContain(text)
      }

      // The post image went through the image pipeline into dist/_astro/.
      const assets = readdirSync(path.join(outDir, '_astro'))
      expect(assets.some((name) => name.includes('pixel'))).toBe(true)
    },
    BUILD_TIMEOUT,
  )

  it(
    'invalid-reference: the build fails with an actionable error',
    () => {
      const { status, output } = build('invalid-reference')

      expect(status).not.toBe(0)
      expect(output).toContain('Invalid content references')
      expect(output).toContain('achievements[0].post')
      expect(output).toContain('no-such-post')
    },
    BUILD_TIMEOUT,
  )
})
