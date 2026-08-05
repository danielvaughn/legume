import { access, readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Resume } from '../schemas/resume'

// Kept in sync with the collection loaders in src/content.config.ts, which
// read the same override.
const DEFAULT_CONTENT_DIR = path.resolve(
  process.cwd(),
  process.env.LEGUME_CONTENT_DIR || 'content',
)

interface PostRef {
  source: string
  slug: string
}

function collectPostRefs(resume: Resume): PostRef[] {
  const refs: PostRef[] = []

  if (resume.bio.post) {
    refs.push({ source: 'bio.post', slug: resume.bio.post })
  }

  resume.jobs.forEach((job, i) => {
    if (job.post) {
      refs.push({ source: `jobs[${i}].post`, slug: job.post })
    }

    job.highlights.forEach((highlight, j) => {
      if (highlight.post) {
        refs.push({
          source: `jobs[${i}].highlights[${j}].post`,
          slug: highlight.post,
        })
      }
    })
  })

  resume.projects.forEach((project, i) => {
    if (project.post) {
      refs.push({ source: `projects[${i}].post`, slug: project.post })
    }
  })

  resume.achievements.forEach((achievement, i) => {
    if (achievement.post) {
      refs.push({ source: `achievements[${i}].post`, slug: achievement.post })
    }
  })

  return refs
}

// Matches markdown links and images: ![alt](target) and [text](target).
const MARKDOWN_LINK = /!?\[[^\]]*\]\(([^)\s]+)(?:\s[^)]*)?\)/g

function isExternal(target: string): boolean {
  return /^([a-z][a-z0-9+.-]*:|#)/i.test(target)
}

async function checkPostFiles(
  slugs: string[],
  problems: string[],
  contentDir: string,
) {
  const postsDir = path.join(contentDir, 'posts')

  for (const slug of slugs) {
    const postFile = path.join(postsDir, `${slug}.md`)
    const markdown = await readFile(postFile, 'utf-8')

    for (const match of markdown.matchAll(MARKDOWN_LINK)) {
      const target = match[1]

      if (isExternal(target) || target.startsWith('/')) continue

      const resolved = path.resolve(path.dirname(postFile), target)

      try {
        await access(resolved)
      } catch {
        problems.push(
          `posts/${slug}.md: broken relative link "${target}" (resolves to ${path.relative(contentDir, resolved)})`,
        )
      }
    }
  }
}

export interface AvailablePosts {
  published: string[]
  drafts: string[]
}

// The filesystem-independent checks: duplicate slugs and résumé post
// references. Exported for direct unit testing.
export function findReferenceProblems(
  resume: Resume,
  posts: AvailablePosts,
): string[] {
  const problems: string[] = []
  const slugs = [...posts.published, ...posts.drafts]
  const publishedSet = new Set(posts.published)
  const draftSet = new Set(posts.drafts)

  // Duplicate slugs. Slugs are file paths so exact duplicates cannot occur,
  // but case-insensitive collisions break deploys to case-insensitive hosts.
  const seen = new Map<string, string>()
  for (const slug of slugs) {
    const key = slug.toLowerCase()
    const existing = seen.get(key)

    if (existing) {
      problems.push(`duplicate post slug: "${existing}" and "${slug}"`)
    } else {
      seen.set(key, slug)
    }
  }

  for (const ref of collectPostRefs(resume)) {
    if (draftSet.has(ref.slug)) {
      problems.push(
        `resume.yaml: ${ref.source} references draft post "${ref.slug}" (publish it or remove the reference before building for production)`,
      )
    } else if (!publishedSet.has(ref.slug)) {
      problems.push(
        `resume.yaml: ${ref.source} references missing post "${ref.slug}"`,
      )
    }
  }

  return problems
}

export async function validateContent(
  resume: Resume,
  posts: AvailablePosts,
  contentDir: string = DEFAULT_CONTENT_DIR,
): Promise<void> {
  const problems = findReferenceProblems(resume, posts)

  await checkPostFiles([...posts.published, ...posts.drafts], problems, contentDir)

  if (problems.length > 0) {
    throw new Error(
      `Invalid content references:\n${problems.map((p) => `  ${p}`).join('\n')}`,
    )
  }
}
