import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const BUILD_TIMEOUT = 120_000

// Runs a real `astro build` into a fresh temp directory and returns where it
// landed. `contentDir` is a path relative to the repo root (omit it to build
// the starter content shipped in content/).
export function buildSite(contentDir?: string) {
  const outDir = mkdtempSync(path.join(tmpdir(), 'legume-build-'))

  // Force a fresh content-layer sync so builds never see another content
  // directory's cached entries.
  rmSync(path.join(ROOT, '.astro', 'data-store.json'), { force: true })
  rmSync(path.join(ROOT, 'node_modules', '.astro', 'data-store.json'), {
    force: true,
  })

  // Vitest exports NODE_ENV=test plus DEV/PROD/MODE, which the spawned build
  // would absorb into import.meta.env — draft posts would then leak into
  // "production" output. Scrub them so the build behaves like a real one.
  const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'production' }
  delete env.DEV
  delete env.PROD
  delete env.MODE
  delete env.BASE_URL
  delete env.SSR

  if (contentDir) {
    env.LEGUME_CONTENT_DIR = contentDir
  } else {
    delete env.LEGUME_CONTENT_DIR
  }

  const result = spawnSync(
    process.execPath,
    ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', outDir],
    { cwd: ROOT, encoding: 'utf-8', timeout: BUILD_TIMEOUT, env },
  )

  return { ...result, outDir, output: `${result.stdout}\n${result.stderr}` }
}
