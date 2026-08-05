# Content fixtures

A miniature `content/` directory for unit-testing the filesystem checks in
`src/utils/validate.ts` (see `src/utils/validate.test.ts`).

- `posts/good-post.md` — every link kind the checker must accept: external,
  in-page anchor, absolute path, and a resolvable relative image.
- `posts/nested/story.md` — a nested slug whose relative links resolve from
  its own directory.
- `posts/broken-link.md` — a missing relative image and a missing relative
  document link; both must be reported.
- `images/exists.png` — not a real image; only its existence matters here.
