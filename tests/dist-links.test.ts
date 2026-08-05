import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { BUILD_TIMEOUT, buildSite } from './build-helper'

// Builds the starter content and verifies that every internal link and asset
// referenced by the generated HTML actually exists in dist/. External URLs
// (including canonical_url-based ones), mailto:, and tel: are out of scope.

let outDir: string

afterAll(() => {
  if (outDir) rmSync(outDir, { recursive: true, force: true })
})

function* htmlFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) {
      yield* htmlFiles(full)
    } else if (name.endsWith('.html')) {
      yield full
    }
  }
}

// href/src attribute values plus every URL inside a srcset.
function collectRefs(html: string): string[] {
  const refs: string[] = []

  for (const match of html.matchAll(/\b(?:href|src)="([^"]*)"/g)) {
    refs.push(match[1])
  }
  for (const match of html.matchAll(/\bsrcset="([^"]*)"/g)) {
    for (const candidate of match[1].split(',')) {
      const url = candidate.trim().split(/\s+/)[0]
      if (url) refs.push(url)
    }
  }

  return refs
}

function isInternal(ref: string): boolean {
  // Root-relative paths only; scheme'd URLs, protocol-relative URLs, and
  // in-page anchors are not checkable against dist/.
  return ref.startsWith('/') && !ref.startsWith('//')
}

// A root-relative URL resolves if it is a file, a directory with an
// index.html, or an .html file without its extension.
function resolves(dist: string, ref: string): boolean {
  const clean = ref.split('#')[0].split('?')[0]
  const target = path.join(dist, decodeURIComponent(clean))

  if (existsSync(target)) {
    return !statSync(target).isDirectory() ||
      existsSync(path.join(target, 'index.html'))
  }

  return existsSync(`${target}.html`)
}

describe('starter dist/ integrity', () => {
  it(
    'every internal link and asset in the built site resolves',
    () => {
      const build = buildSite()
      outDir = build.outDir
      expect(build.status, build.output).toBe(0)

      const problems: string[] = []
      let checked = 0

      for (const file of htmlFiles(outDir)) {
        const page = path.relative(outDir, file)
        const refs = collectRefs(readFileSync(file, 'utf-8'))

        for (const ref of refs.filter(isInternal)) {
          checked++
          if (!resolves(outDir, ref)) {
            problems.push(`${page}: broken reference "${ref}"`)
          }
        }
      }

      expect(problems).toEqual([])

      // Guard against the checker silently checking nothing: the starter
      // site links at least its stylesheet, favicon, and post pages.
      expect(checked).toBeGreaterThan(20)
    },
    BUILD_TIMEOUT,
  )
})
