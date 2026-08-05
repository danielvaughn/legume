import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { resumeSchema } from './schemas/resume'
import { siteSchema } from './schemas/site'
import { postFrontmatterSchema } from './schemas/post'

// All publisher-owned content lives in content/ (see content/README.md).
// LEGUME_CONTENT_DIR points builds at a different content directory; it
// exists for the build tests in tests/ and is not a publisher-facing setting.
const contentDir = process.env.LEGUME_CONTENT_DIR || './content'

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: `${contentDir}/posts` }),
  schema: postFrontmatterSchema,
})

const resume = defineCollection({
  loader: glob({ pattern: 'resume.yaml', base: contentDir }),
  schema: resumeSchema,
})

const site = defineCollection({
  loader: glob({ pattern: 'site.yaml', base: contentDir }),
  schema: siteSchema,
})

export const collections = { posts, resume, site }
