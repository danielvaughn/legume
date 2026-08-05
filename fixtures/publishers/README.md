# Publisher fixtures

Complete `content/` directories for the build tests in `tests/build.test.ts`.
Each one is a representative publisher; the tests point a real `astro build`
at them via the `LEGUME_CONTENT_DIR` environment variable.

- `minimal/` — only the required bio fields and zero posts. Must build.
- `complete/` — every supported field: linked posts from all résumé
  sections, a curated post with an image, a draft, and a nested slug.
  Must build, with the draft excluded from output.
- `invalid-reference/` — schema-valid but references a post that does not
  exist. Must fail the build with an actionable error.

Run them with `npm run test:build`.
