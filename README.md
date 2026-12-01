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

## Permissions

Settings > Administration panel > Roles > Plugins > Open editor guide:

| Action                 | Allows                                  |
| ---------------------- | --------------------------------------- |
| Read                   | Open the tour builder and see all tours |
| Create, Update, Delete | Change tours (development mode only)    |

## Security

Please report vulnerabilities privately, see [SECURITY.md](https://github.com/FR-95/strapi-plugin-open-editor-guide/blob/main/SECURITY.md).

## License

[MIT](LICENSE)
