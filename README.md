<img src="https://raw.githubusercontent.com/FR-95/strapi-plugin-open-editor-guide/main/docs/media/logo.png" alt="" width="96" align="right">

# Open Editor Guide

Guided tours and field hints for editors in the Strapi 5 admin panel, built on [driver.js](https://driverjs.com). Tours are JSON files in your project: versioned, reviewed and deployed with the content types they explain, and built in the admin panel in development mode.

[![npm](https://img.shields.io/npm/v/strapi-plugin-open-editor-guide)](https://www.npmjs.com/package/strapi-plugin-open-editor-guide)
[![Strapi](https://img.shields.io/badge/Strapi-5.62%2B-4945ff)](#compatibility)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

> **Not released yet.** The package is not on npm yet; the first release and its changelog follow.

![A tour explains the fields of an article step by step; afterwards a field hint explains the URL path](https://raw.githubusercontent.com/FR-95/strapi-plugin-open-editor-guide/main/docs/media/tour.gif)

## Features

- **Tours per content type:** a tour walks editors through the fields of a content type, in the order of the edit layout, with your explanation for each field. Fields without an own step can be explained automatically with their label and description from the Content Manager configuration.
- **Use case tours:** a tour leads through several views for one task, for example from the global settings to the list of categories and on to a new article. It pauses when the editor leaves the path and continues where they stopped.
- **Field hints:** dots next to fields open a short explanation, without starting a tour. Editors hide a hint once they know the field.
- **Audiences:** a tour can be limited to admin roles, for example to editors.
- **Tours are code, like content types:** each tour is a JSON file in your project, versioned, reviewed and deployed with the content types it describes. A JSON schema gives code editors completion and checks.
- **Builder:** in development mode you build tours in the admin panel under Settings > Guided Tours, with a preview in the edit view. In production the builder is read-only.
- **For editors:** a Guide panel in the edit view, an automatic start on the first visit, progress per user, and an overview page in the main menu.
- **Multilingual:** tour texts per admin language; plugin interface in English and German.
- **Checked in CI:** a command checks the tour files against your content types without starting Strapi, names renamed fields and can fix them.
- **Secure by design:** admin-only API with role-based permissions, files are written only in development mode, tour texts are never rendered as HTML, one runtime dependency (driver.js, without own dependencies).

Next: support for AI coding agents, which write tour files and check them with the command-line check.

## Screenshots

| A tour step in the edit view                           | Dark mode                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------ |
| ![Tour step highlighting the title field][tour-step]   | ![Tour step on the cover image field in dark mode][tour-step-dark] |
| **A field hint**                                       | **A use case tour across views**                                   |
| ![Field hint next to the URL path field][field-hint]   | ![Use case tour step in the list of categories][use-case-tour]     |
| **The overview for editors**                           | **The builder in Settings**                                        |
| ![Overview of the tours with their progress][overview] | ![Builder editing the steps of a tour][builder-editor]             |

[tour-step]: https://raw.githubusercontent.com/FR-95/strapi-plugin-open-editor-guide/main/docs/media/tour-step.png
[tour-step-dark]: https://raw.githubusercontent.com/FR-95/strapi-plugin-open-editor-guide/main/docs/media/tour-step-dark.png
[field-hint]: https://raw.githubusercontent.com/FR-95/strapi-plugin-open-editor-guide/main/docs/media/field-hint.png
[use-case-tour]: https://raw.githubusercontent.com/FR-95/strapi-plugin-open-editor-guide/main/docs/media/use-case-tour.png
[overview]: https://raw.githubusercontent.com/FR-95/strapi-plugin-open-editor-guide/main/docs/media/overview.png
[builder-editor]: https://raw.githubusercontent.com/FR-95/strapi-plugin-open-editor-guide/main/docs/media/builder-editor.png

## Compatibility

| Plugin | Strapi          | Node.js |
| ------ | --------------- | ------- |
| 0.x    | 5.62.0 or later | 22, 24  |

Changes are listed in the [changelog](CHANGELOG.md).

## Installation

```sh
npm install strapi-plugin-open-editor-guide
```

Optional, in `config/plugins.ts`:

```ts
export default () => ({
  'open-editor-guide': {
    enabled: true,
  },
});
```

Rebuild the admin panel (`npm run build`) and restart Strapi.

## Getting started

Your first tour, in development mode:

1. Start Strapi with `npm run develop` and sign in as an administrator.
2. Open Settings > Guided Tours and select New tour. Choose the kind Content type tour and the content type, for example Article.
3. Select Add steps for the layout fields. Each field of the edit view gets a step with its label as title and its description as text. Remove the steps you do not need, reorder the rest and write the texts. The builder offers English and German; other languages can be added in the file.
4. Select Preview: the tour runs in the edit view of the content type, without saving.
5. Select Save. The builder writes `src/open-editor-guide/tours/<id>.json`, and Strapi restarts.
6. Commit the file and deploy it with your code. Editors see the tour in the edit view and in Guided Tours in the main menu; with Start automatically on the first visit, it opens once for each editor.

Next steps: a [use case tour](#use-case-tours) across several views, [field hints](#field-hints), and [the check in CI](#checking-tours-in-ci). You can also write the files by hand; the [JSON schema](#tour-files) completes and checks them in your code editor.

## For editors

- **Guide panel:** the edit view of a content type with tours shows a Guide panel. It lists the tours, starts them and marks completed ones.
- **Automatic start:** a tour with `autoStart` opens once per user on the first visit of the edit view. Closing it counts as seen. Raise the tour `version` to show it again.
- **Overview:** Guided Tours in the main menu lists all tours by category. Starting a tour opens the right view: the create view of a collection type, the list if the user may not create entries (the tour then starts in the entry they open), or the single type. Progress can be reset there.
- **Use case tours** start only from the overview, never automatically. The last step in a view, Continue: _name_, opens the next view. If the editor leaves the path, the tour pauses; the overview and the next view offer to continue it.
- **Visibility:** a user sees the tours of the content types they may read in the Content Manager; for a use case tour they need to read all of its content types. A tour with `roles` is shown only to users with one of these roles. No extra permission is needed.
- **Field hints:** a field with a hint shows a pulsing dot. It opens a short explanation; Got it hides the hint for this user. The Guide panel shows hidden hints again.
- **Strapi's onboarding tour:** Strapi shows its own guided tour to the first super admin. It is separate from this plugin, and its dialogs can cover a tour; finish or skip it first.

## Tour files

Each tour is one JSON file in `src/open-editor-guide/tours/`, named after its ID:

```json
{
  "$schema": "../../../node_modules/strapi-plugin-open-editor-guide/tour.schema.json",
  "formatVersion": 1,
  "id": "article-basics",
  "kind": "contentType",
  "contentType": "api::article.article",
  "title": {
    "en": "Writing an article",
    "de": "Einen Artikel erfassen"
  },
  "autoStart": true,
  "steps": [
    {
      "id": "title",
      "target": {
        "type": "field",
        "field": "title"
      },
      "title": {
        "en": "Title",
        "de": "Titel"
      },
      "body": {
        "en": "A short, **precise** title.",
        "de": "Ein kurzer, **präziser** Titel."
      }
    }
  ]
}
```

- **Editor support:** `$schema` points to `tour.schema.json` in the plugin package; code editors then complete and check the file. The builder adds it to new files. Adjust the path if your `node_modules` folder is elsewhere, for example in a monorepo.
- **Targets:**
  - `field`: an attribute, or a field of a component such as `seo.metaTitle`. A dynamic zone can be a target as a whole, not the fields inside it.
  - `anchor`: a part of the admin panel. Edit view: `cm.locale` (locale switch), `cm.entryActions` (save and publish), `guide.panel` (the Guide panel). List view: `cm.list.create` (the button for a new entry), `cm.list.table` (the list of entries).
  - `selector`: a CSS selector, for everything else.
  - `none`: a centered step without highlight.
- **Order:** steps before the first field step come first, field steps follow the edit layout of the environment, and the remaining steps come last.
- **Optional fields:** `version`, `summary`, `category`, `position` (order in the overview), `enabled`, `roles` (admin role codes such as `strapi-editor`; the builder lists the roles by name), `autoStart`, `autoFields` (default `true`), `ignoredFields` (fields without an automatic step) and, per step, `placement` (`top`, `right`, `bottom` or `left`).
- **Texts** exist per admin language and fall back to the language without region, then English, then the first one. Step texts support a small Markdown subset: `**bold**`, `*italic*`, `` `code` ``, lists, line breaks and `[links](https://…)`. HTML is shown as text, never rendered.
- **Loading:** in development mode the plugin reads the folder on every request. In production it reads it once at startup, from the build (`dist/src`) if present. TypeScript projects copy the files there if `tsconfig.json` includes `src/**/*.json`, as Strapi's default does.
- **Validation:** an invalid file is skipped and logged at startup; fields that the content type does not have are logged as warnings. Strapi always starts. To catch these problems before deployment, see [Checking tours in CI](#checking-tours-in-ci).

### Use case tours

A tour with `"kind": "scenario"` has no `contentType`; each step names its `location` instead:

```json
{
  "$schema": "../../../node_modules/strapi-plugin-open-editor-guide/tour.schema.json",
  "formatVersion": 1,
  "id": "website-setup",
  "kind": "scenario",
  "title": {
    "en": "Set up the website",
    "de": "Website einrichten"
  },
  "roles": [
    "strapi-editor"
  ],
  "steps": [
    {
      "id": "site-name",
      "location": {
        "view": "edit",
        "contentType": "api::global.global"
      },
      "target": {
        "type": "field",
        "field": "siteName"
      },
      "title": {
        "en": "Name of the website"
      },
      "body": {
        "en": "Shown in the browser tab."
      }
    },
    {
      "id": "categories",
      "location": {
        "view": "list",
        "contentType": "api::category.category"
      },
      "target": {
        "type": "anchor",
        "anchor": "cm.list.create"
      },
      "title": {
        "en": "Categories"
      },
      "body": {
        "en": "Create the categories before the first article."
      }
    }
  ]
}
```

- **Locations:** the `edit` or `list` view of a content type. Single types have no list view. An `edit` location of a collection type opens the create view. Settings pages cannot be locations.
- **Order:** steps run in the order of the file. Consecutive steps at the same location run in one go; the last of them opens the next location.
- **Targets:** field targets work in the edit view and refer to the content type of the location. Use case tours have no automatic field steps and no automatic start.

### Field hints

A file with `"kind": "hints"` holds hints for the edit view of one content type. It lives in the same folder as the tours but is not listed on the overview page:

```json
{
  "$schema": "../../../node_modules/strapi-plugin-open-editor-guide/tour.schema.json",
  "formatVersion": 1,
  "id": "article-hints",
  "kind": "hints",
  "contentType": "api::article.article",
  "hints": [
    {
      "id": "slug",
      "target": {
        "type": "field",
        "field": "slug"
      },
      "title": {
        "en": "Address of the article"
      },
      "body": {
        "en": "Generated from the title. Change it only before the first publication."
      }
    }
  ]
}
```

- **Targets:** a field, an anchor or a CSS selector, as for tour steps. A hint needs an element, so `none` is not possible.
- **Texts:** `title` is optional; the dot is then named after the field. `body` uses the same Markdown subset as tour steps.
- **Dismissed hints** are stored per user. Raise `version` to show them to everyone again. `roles` and `enabled` work as for tours.
- **Tours first:** while a tour runs, the hints of the view stay hidden.

## Builder

![The builder opens a tour, then previews it in the edit view](https://raw.githubusercontent.com/FR-95/strapi-plugin-open-editor-guide/main/docs/media/builder.gif)

Settings > Guided Tours lists all tour files with the problems found while loading them. The button How tours work explains the builder with a short tour.

- **Development mode** (`strapi develop`): create, edit and delete tours. Add steps for the layout fields creates a step for every field of the edit layout without one, titled with its label and explained with its description. Saving writes the file in `src/open-editor-guide/tours/`; Strapi then restarts, as after a change in the Content-Type Builder, and the builder waits for it. Commit the files with your code.
- **Kind:** a content type tour, a use case tour or field hints. Changing the kind keeps the texts and steps where the new kind has them. Each step of a use case tour has a view and a content type; a new step starts where the previous one is.
- **Production:** the builder is read-only.
- **Preview:** runs the tour as it is in the editor, unsaved: a content type tour in the edit view of its content type, a use case tour from its first location through all views, field hints in the edit view of their content type. It works in both modes and records no progress.

## Checking tours in CI

A renamed or removed field leaves tour steps pointing to nothing. Strapi only logs a warning at startup, so the package brings a command that checks the tour files against the content types and components of the project. It reads the schema files and does not start Strapi, so it needs no database.

```sh
npx open-editor-guide check                    # format, content types and fields
npx open-editor-guide check --base HEAD        # also: fields renamed since the last commit
npx open-editor-guide check --base HEAD --fix  # write unambiguous renames into the tour files
```

- **Result:** every problem fails the check with exit code 1, including what Strapi only logs as a warning. Exit code 2 means the check could not run, for example outside a Strapi project. `--json` prints the result for other tools; `--dir <path>` checks another folder.
- **Renamed fields:** `--base <revision>` compares the schema files with a Git revision, more precisely with the merge base of the revision and `HEAD`. A removed and an added field of the same type in the same content type or component count as a rename, and the check names the new field. `--fix` writes unambiguous renames into the tour files and changes nothing else. Renamed content types and components are reported as missing.
- **Limits:** content types of plugins, such as `plugin::users-permissions.user`, are checked only if the project extends them in `src/extensions`; the check lists the others as not checked. Schemas defined in JavaScript or TypeScript files are not read. Strapi checks both at startup.

In GitHub Actions, check pull requests against their target branch. The check needs the history of that branch:

```yaml
- uses: actions/checkout@v7
  with:
    fetch-depth: 0
- run: npm ci
- name: Check guided tours
  env:
    BASE_REF: ${{ github.base_ref }}
  run: npx open-editor-guide check --base "origin/$BASE_REF"
```

## Permissions

Settings > Administration panel > Roles > Plugins > Open editor guide:

| Action                 | Allows                                                       |
| ---------------------- | ------------------------------------------------------------ |
| Read                   | Open the builder, see all tours and preview them             |
| Create, Update, Delete | Create, change and delete tour files (development mode only) |

## Data and privacy

The plugin collects no usage data and sends no requests outside your Strapi instance. It stores the progress of each admin user (tour, version, status, current step and dismissed hints) in its own content type `plugin::open-editor-guide.progress`, which is hidden in the Content Manager. The entries of a user are deleted with the user.

## Support

- **Questions and bugs:** open an [issue](https://github.com/FR-95/strapi-plugin-open-editor-guide/issues/new/choose). For a bug, include the Strapi and plugin versions, the tour file and the steps to reproduce it.
- **Ideas:** open a feature request in the same place.
- **Security:** please report vulnerabilities privately, see [SECURITY.md](https://github.com/FR-95/strapi-plugin-open-editor-guide/blob/main/SECURITY.md).

## Contributing

Pull requests are welcome. Setup, conventions and tests are described in [CONTRIBUTING.md](https://github.com/FR-95/strapi-plugin-open-editor-guide/blob/main/CONTRIBUTING.md).

## License

[MIT](LICENSE)
