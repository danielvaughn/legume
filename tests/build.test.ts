import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'

// Full `astro build` runs against the fixture publishers in
// fixtures/publishers/, selected via LEGUME_CONTENT_DIR. Each build takes a
// few seconds, so these live outside `npm test` (run with `npm run test:build`).

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const BUILD_TIMEOUT = 120_000

const outDirs: string[] = []

afterAll(() => {
  for (const dir of outDirs) rmSync(dir, { recursive: true, force: true })
})

function build(publisher: string) {
  const outDir = mkdtempSync(path.join(tmpdir(), `legume-${publisher}-`))
  outDirs.push(outDir)

  // Force a fresh content-layer sync so fixture publishers never see each
  // other's (or the starter's) cached entries.
  rmSync(path.join(ROOT, '.astro', 'data-store.json'), { force: true })
  rmSync(path.join(ROOT, 'node_modules', '.astro', 'data-store.json'), {
    force: true,
  })

  // Vitest exports NODE_ENV=test plus DEV/PROD/MODE, which the spawned build
  // would absorb into import.meta.env — draft posts would then leak into
  // "production" output. Scrub them so the build behaves like a real one.
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: 'production',
    LEGUME_CONTENT_DIR: `fixtures/publishers/${publisher}`,
  }
  delete env.DEV
  delete env.PROD
  delete env.MODE
  delete env.BASE_URL
  delete env.SSR

  const result = spawnSync(
    process.execPath,
    ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', outDir],
    { cwd: ROOT, encoding: 'utf-8', timeout: BUILD_TIMEOUT, env },
  )

  return { ...result, outDir, output: `${result.stdout}\n${result.stderr}` }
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
