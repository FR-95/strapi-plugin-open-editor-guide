# Open Editor Guide

Configurable guided tours for editors in the Strapi 5 admin panel, built on [driver.js](https://driverjs.com).

> **Status: early development, not yet published.** This README describes the planned scope. See the [changelog](CHANGELOG.md) for what is released.

## Features (planned for 0.1)

- **Tours per content type:** integrators choose which fields a tour shows, in which order, with which explanation. Fields without an own step can be explained automatically with the label and description from the Content Manager configuration.
- **Tours are code, like content types:** each tour is a JSON file in your project, versioned, reviewed and deployed with the content types it describes. In development mode you build tours in the admin panel under Settings > Guided Tours; in production the builder is read-only.
- **For editors:** a panel in the edit view starts the tour, tours start automatically on the first visit, progress is saved per user, and an overview page lists all tours.
- **Multilingual:** tour texts per admin language, plugin interface in English and German.
- **Secure by design:** admin-only API with role-based permissions, the builder writes files only in development mode, tour texts are never rendered as HTML, one runtime dependency (driver.js, without own dependencies).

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

## Tour files

Each tour is one JSON file in `src/open-editor-guide/tours/`, named after its ID:

```json
{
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
        "en": "A short, precise title.",
        "de": "Ein kurzer, präziser Titel."
      }
    }
  ]
}
```

- **Targets:** `field` (an attribute or a component path such as `seo.metaTitle`), `anchor` (a named part of the admin panel such as `cm.locale`), `selector` (a CSS selector) or `none` (a centered step).
- **Optional fields:** `version` (raise it to show an auto-start tour again), `summary`, `category`, `position`, `enabled`, `autoStart`, `autoFields` (explain fields without an own step from the Content Manager configuration, default `true`) and `ignoredFields`.
- **Texts** are plain text per admin language; they are never rendered as HTML.
- **Loading:** in development mode the plugin reads the folder on every request. In production it reads the folder once at startup, from the build (`dist/src`) if present. TypeScript projects copy the files there if `tsconfig.json` includes `src/**/*.json`, as Strapi's default does.
- **Validation:** an invalid file is skipped and logged at startup; fields that the content type does not have are logged as warnings. Strapi always starts.

## Builder

Settings > Guided Tours lists all tour files with the problems found while loading them.

- **Development mode** (`strapi develop`): create, edit and delete tours. Saving writes the file in `src/open-editor-guide/tours/`; Strapi then restarts, as after a change in the Content-Type Builder. Commit the files with your code.
- **Production:** the builder is read-only.
- **Preview:** runs the tour as it is in the editor, unsaved, in the edit view of its content type. It works in both modes and records no progress.

## Permissions

Editors see the tours of the content types they may read in the Content Manager; no extra permission is needed.

Settings > Administration panel > Roles > Plugins > Open editor guide:

| Action                 | Allows                                  |
| ---------------------- | --------------------------------------- |
| Read                   | Open the tour builder and see all tours |
| Create, Update, Delete | Change tours (development mode only)    |

## Security

Please report vulnerabilities privately, see [SECURITY.md](https://github.com/FR-95/strapi-plugin-open-editor-guide/blob/main/SECURITY.md).

## License

[MIT](LICENSE)
