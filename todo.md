# Legumé Roadmap

Legumé is a file-based publishing template for a résumé and the stories
behind it. Each installation represents one publisher. Structured data,
Markdown, and images are compiled into a portable static website that can be
hosted anywhere.

The repository is the CMS. Legumé does not require a database, authentication,
a publishing API, a CLI, or a server runtime.

## 1. Establish the static architecture

- [x] Change Astro from server output to static output.
- [x] Remove the Node server adapter and unused hosting adapters.
- [x] Remove the registration and upload API routes.
- [x] Remove API-key authentication.
- [x] Remove Google Cloud Storage and all remote-content code.
- [x] Remove server-only dependencies.
- [x] Remove the Cloud Run build and deployment configuration.
- [x] Confirm `npm run build` produces a self-contained `dist/` directory.
- [x] Confirm the built site works when served by a basic static file server.

### Complete when

The site builds without credentials or network access and `dist/` contains
everything required to view it.

## 2. Define the content boundary

- [x] Create one clearly documented directory for publisher-owned content.
- [x] Move the résumé data, Markdown posts, and images into that directory.
- [x] Add site-level configuration for title, description, canonical URL,
      language, and other metadata.
- [x] Remove hardcoded references to `danielvaughn` and personal contact data
      from components and routes.
- [x] Decide which example content ships with the template: a fictional
      starter publisher with a small number of jobs and posts that exercises
      every supported field. Daniel's real content remains in `content/`
      while sections 3–5 are built against realistic data; the swap to
      starter content happens in section 6.
- [x] Document how someone replaces the example content with their own.

### Complete when

A new publisher can customize the site by editing content and configuration
without modifying application code.

## 3. Model and validate the résumé

- [x] Define a schema for bio, contact details, skills, experience, education,
      projects, achievements, and post references.
- [x] Make optional and required fields explicit.
- [x] Validate the résumé during development and builds.
- [x] Report useful errors with the source file and invalid field.
- [x] Validate dates and render all date ranges from content data.
- [x] Validate that every referenced post and image exists.
- [x] Detect duplicate post slugs and broken internal links.
- [x] Add representative valid and invalid schema fixtures.

### Complete when

Invalid content stops the build with an actionable error, and templates do not
silently assume missing or hardcoded values.

## 4. Build the publishing model

- [x] Upgrade Astro to the current major version so content loading is built
      on the modern Content Layer API rather than migrated later.
- [x] Adopt Astro content collections for build-time content loading.
- [x] Define Markdown frontmatter for title, summary, publication status,
      ordering, and dates. Résumé linkage intentionally stays in
      `resume.yaml` (`post:` fields) so it has a single source of truth.
- [x] Generate every post route at build time.
- [x] Support draft posts in development while excluding them from production.
- [x] Support local images and optimized image output.
- [x] Support safe Markdown rendering, including headings, lists, code, links,
      and captions. Raw HTML renders as-is: post content is publisher-owned
      and trusted by design.
- [x] Generate stable heading anchors and sensible page metadata.
- [x] Add an RSS or Atom feed for published writing.

### Complete when

Adding a valid Markdown file and referencing it from the résumé is enough to
publish a linked story in the next build.

## 5. Design the single-publisher site

- [x] Replace `/resume/:user` with routes appropriate to one publisher per
      build: the résumé is `/` and posts live at `/posts/<slug>`. The
      `publisher_slug` setting is gone entirely.
- [x] Decide whether the résumé is the home page or lives at `/resume`: the
      résumé is the home page.
- [x] Create a useful home page that explains the publisher and surfaces recent
      or featured writing. The résumé is the home page; posts curated with
      frontmatter appear in its Writing section, and all posts are listed
      at `/posts`.
- [x] Render all supported résumé sections, including projects.
- [x] Add post index, post detail, not-found, and error states.
- [x] Add consistent navigation between the home page, résumé, and posts.
- [x] Make external links, contact links, and downloadable resources derive
      from publisher content.
- [x] Verify responsive, dark-mode, keyboard, and screen-reader behavior.
      Dark mode was dead (selector strategy with nothing toggling it) and now
      follows the OS preference via the media strategy.
- [x] Add print styles for a clean paper résumé.

### Complete when

The generated site feels complete as both a professional résumé and a small
career-focused publication on mobile, desktop, screen, and paper.

## 6. Make the template reusable

- [x] Separate publisher content from template source in the repository layout.
- [x] Provide minimal starter content that demonstrates every supported field.
      The starter publisher is the fictional Avery Example; Daniel's real
      content lives in git history at commit 9979e53 and moves to a private
      repo built from that commit.
- [x] Add documented theme tokens for color, typography, spacing, and identity.
- [x] Provide favicon, social-card, and metadata customization.
- [x] Document local development, content authoring, validation, building, and
      static deployment.
- [x] Document the content schema with complete examples.
- [x] Add a clean-start checklist for new publishers.
- [x] Ensure the template name and example identity do not leak into generated
      sites unless configured.

### Complete when

Someone unfamiliar with the codebase can clone the repository, replace the
example content, preview it locally, and produce their own static site using the
README alone.

## 7. Add confidence and deployment examples

- [x] Add unit tests for schema validation, date formatting, and content
      reference resolution.
- [x] Add build tests for representative publisher fixtures.
- [x] Add checks for broken links and missing assets in `dist/`.
- [x] ~~Add formatting, type-checking, testing, and static-build checks to
      CI.~~ Decided against CI: all checks (`npm test`, `npm run test:build`,
      `npm run build`) run locally.
- [ ] Document deployment of `dist/` to at least one static host.
- [ ] Keep hosting-specific configuration optional and outside the core build.
- [ ] Verify the site works beneath a configurable base path.

### Complete when

Every change is automatically checked against a valid static build, and the
output can be deployed without a Node process or provider-specific backend.

## Later, only after the template is solid

- [ ] Generate a downloadable PDF as an additional build artifact.
- [ ] Generate social preview images for posts.
- [ ] Support multiple visual themes.
- [ ] Support importing common résumé formats if there is demonstrated demand.
- [ ] Package the template for one-command project scaffolding if manual cloning
      becomes a recurring problem.

These are enhancements, not requirements for the initial static-template
release.
