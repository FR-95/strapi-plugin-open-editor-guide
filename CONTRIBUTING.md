# Contributing

Thank you for helping. This guide covers setup, conventions and pull requests.

## Setup

Requirements: Node.js 22 or 24 (see `.nvmrc`), npm 10 or later.

```sh
npm ci
npm run check   # lint, typecheck, unit tests, build, Strapi Plugin SDK verify, package check
```

To try a change in a Strapi 5 project, link the plugin with the Strapi Plugin SDK:

```sh
npm run watch:link                                       # in this repository: rebuilds and publishes to yalc
npx yalc add --link strapi-plugin-open-editor-guide      # in the Strapi project, once
npm install && npm run develop                           # in the Strapi project
```

## Conventions

- Code, identifiers, comments and documentation are English. User-facing texts live in `admin/src/translations/*.json` (English and German). German is Swiss Standard German: the formal «Sie» like the Strapi admin, and «ss» instead of «ß». A unit test checks that every key exists in both files.
- Tour content that users enter never reaches the DOM as HTML: no `innerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML` or HTML strings for driver.js. A Biome rule enforces it.
- driver.js is the only runtime dependency. Open an issue before proposing another one; `npm run pack:check` rejects unapproved ones. Development dependencies are pinned to exact versions.
- Use the Strapi design system and the public admin APIs (`@strapi/strapi/admin`). Wrap anything marked `unstable_` in one module.
- Server routes are admin routes with authentication and the plugin's permissions; no Content API routes.
- Comments explain constraints the code cannot show, nothing else.

## Tests

- Unit tests sit next to the code as `*.test.ts` and run with `npm test`.
- New behaviour needs a test. Bugs get a test that fails without the fix.
- The maintainer runs end-to-end tests against Strapi apps in development and production mode before each release. Describe in the pull request how you tested the change in a Strapi project.

## Commits and pull requests

Commit messages and pull request titles follow [Conventional Commits](https://www.conventionalcommits.org):

```
feat(admin): add step reordering to the tour builder
fix(server): reject tours with unknown content types
docs: describe the tour file format
feat!: rename the tour key field
```

Types: `feat`, `fix`, `perf`, `docs`, `refactor`, `test`, `build`, `ci`, `chore`, `style`, `revert`. Useful scopes: `admin`, `server`, `runtime`, `builder`, `cli`, `deps`.

Pull requests are squash-merged, so the title becomes the commit on `main` and the changelog entry. `feat` and `fix` appear in the changelog; breaking changes need `!` and a `BREAKING CHANGE:` footer that explains the migration.

## Releases

Maintainers release with release-please: it keeps a release pull request with the version and the changelog up to date, and merging it publishes the package to npm with provenance.
