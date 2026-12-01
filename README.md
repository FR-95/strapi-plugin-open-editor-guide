# Open Editor Guide

Configurable guided tours for editors in the Strapi 5 admin panel, built on [driver.js](https://driverjs.com).

> **Status: not yet published.** The features below are implemented for the first release, 0.1. See the [changelog](CHANGELOG.md) for what is released.

## Features

- **Tours per content type:** a tour walks editors through the fields of a content type, in the order of the edit layout, with your explanation for each field. Fields without an own step can be explained automatically with their label and description from the Content Manager configuration.
- **Tours are code, like content types:** each tour is a JSON file in your project, versioned, reviewed and deployed with the content types it describes. A JSON schema gives code editors completion and checks.
- **Builder:** in development mode you build tours in the admin panel under Settings > Guided Tours, with a preview in the edit view. In production the builder is read-only.
- **For editors:** a Guide panel in the edit view, an automatic start on the first visit, progress per user, and an overview page in the main menu.
- **Multilingual:** tour texts per admin language; plugin interface in English and German.
- **Secure by design:** admin-only API with role-based permissions, files are written only in development mode, tour texts are never rendered as HTML, one runtime dependency (driver.js, without own dependencies).

Later: tours across several content types and views for complete use cases, hints and onboarding checklists. See the [plan](https://github.com/FR-95/strapi-plugin-open-editor-guide/blob/main/docs/PLAN.md).

## Compatibility

| Plugin | Strapi          | Node.js |
| ------ | --------------- | ------- |
| 0.x    | 5.62.0 or later | 22, 24  |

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

## For editors

- **Guide panel:** the edit view of a content type with tours shows a Guide panel. It lists the tours, starts them and marks completed ones.
- **Automatic start:** a tour with `autoStart` opens once per user on the first visit of the edit view. Closing it counts as seen. Raise the tour `version` to show it again.
- **Overview:** Guided Tours in the main menu lists all tours by category. Starting a tour opens the right view: the create view of a collection type, the list if the user may not create entries (the tour then starts in the entry they open), or the single type. Progress can be reset there.
- **Visibility:** a user sees the tours of the content types they may read in the Content Manager. No extra permission is needed.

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
  - `anchor`: a part of the admin panel: `cm.locale` (locale switch), `cm.entryActions` (save and publish) or `guide.panel` (the Guide panel).
  - `selector`: a CSS selector, for everything else.
  - `none`: a centered step without highlight.
- **Order:** steps before the first field step come first, field steps follow the edit layout of the environment, and the remaining steps come last.
- **Optional fields:** `version`, `summary`, `category`, `position` (order in the overview), `enabled`, `autoStart`, `autoFields` (default `true`), `ignoredFields` (fields without an automatic step) and, per step, `placement` (`top`, `right`, `bottom` or `left`).
- **Texts** exist per admin language and fall back to the language without region, then English, then the first one. Step texts support a small Markdown subset: `**bold**`, `*italic*`, `` `code` ``, lists, line breaks and `[links](https://…)`. HTML is shown as text, never rendered.
- **Loading:** in development mode the plugin reads the folder on every request. In production it reads it once at startup, from the build (`dist/src`) if present. TypeScript projects copy the files there if `tsconfig.json` includes `src/**/*.json`, as Strapi's default does.
- **Validation:** an invalid file is skipped and logged at startup; fields that the content type does not have are logged as warnings. Strapi always starts.

## Builder

Settings > Guided Tours lists all tour files with the problems found while loading them. The button How tours work explains the builder with a short tour.

- **Development mode** (`strapi develop`): create, edit and delete tours. Add steps for the layout fields creates a step for every field of the edit layout without one, titled with its label and explained with its description. Saving writes the file in `src/open-editor-guide/tours/`; Strapi then restarts, as after a change in the Content-Type Builder, and the builder waits for it. Commit the files with your code.
- **Production:** the builder is read-only.
- **Preview:** runs the tour as it is in the editor, unsaved, in the edit view of its content type. It works in both modes and records no progress.

## Permissions

Settings > Administration panel > Roles > Plugins > Open editor guide:

| Action                 | Allows                                                       |
| ---------------------- | ------------------------------------------------------------ |
| Read                   | Open the builder, see all tours and preview them             |
| Create, Update, Delete | Create, change and delete tour files (development mode only) |

## Security

Please report vulnerabilities privately, see [SECURITY.md](https://github.com/FR-95/strapi-plugin-open-editor-guide/blob/main/SECURITY.md).

## License

[MIT](LICENSE)
