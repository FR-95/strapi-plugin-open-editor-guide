# Security policy

## Supported versions

Until 1.0, only the latest `0.x` release receives security fixes. From 1.0 on, the latest minor release of the current major version is supported.

## Reporting a vulnerability

Please report vulnerabilities privately through [GitHub security advisories](https://github.com/FR-95/strapi-plugin-open-editor-guide/security/advisories/new), not in public issues or discussions. Include the plugin and Strapi versions, the steps to reproduce and the impact you expect.

You can expect an acknowledgement within five working days and an assessment with a planned fix date within ten working days. Reporters are credited in the advisory unless they prefer otherwise.

## Scope

In scope: the npm package `strapi-plugin-open-editor-guide` and this repository's workflows. Vulnerabilities in Strapi itself or in driver.js should go to those projects; we will help coordinate if the plugin is affected.

## Security design

- The plugin exposes admin API routes only, each protected by admin authentication and role-based permissions. It adds no Content API routes.
- Tour texts are rendered without HTML interpretation, so tour authors cannot inject script into other admins' sessions.
- The published package has a single runtime dependency (driver.js), pinned exactly and without transitive dependencies; CI enforces this.
- Releases are built in CI and published with npm trusted publishing and provenance; no long-lived npm tokens exist.
