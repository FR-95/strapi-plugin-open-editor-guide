import type { StrapiApp } from '@strapi/strapi/admin';

import { GuidePanel } from './components/GuidePanel';
import { Initializer } from './components/Initializer';
import { ListGuide } from './components/ListGuide';
import { PluginIcon } from './components/PluginIcon';
import { PERMISSIONS } from './permissions';
import { PLUGIN_ID } from './pluginId';
import { prefixTranslations } from './utils/getTranslation';

const plugin: StrapiApp['appPlugins'][string] = {
  register(app) {
    app.addMenuLink({
      to: `plugins/${PLUGIN_ID}`,
      icon: PluginIcon,
      intlLabel: { id: `${PLUGIN_ID}.menu.label`, defaultMessage: 'Guided Tours' },
      Component: () => import('./pages/GuidesPage'),
      permissions: [],
    });

    app.registerPlugin({
      id: PLUGIN_ID,
      initializer: Initializer,
      isReady: false,
      name: PLUGIN_ID,
    });
  },

  bootstrap(app) {
    const contentManager = app.getPlugin('content-manager') as unknown as {
      apis: { addEditViewSidePanel(panels: unknown[]): void };
      injectComponent(
        view: string,
        zone: string,
        component: { name: string; Component: () => JSX.Element | null }
      ): void;
    };
    contentManager.apis.addEditViewSidePanel([GuidePanel]);
    contentManager.injectComponent('listView', 'actions', {
      name: `${PLUGIN_ID}-list-guide`,
      Component: ListGuide,
    });

    app.addSettingsLink('global', {
      id: PLUGIN_ID,
      to: PLUGIN_ID,
      intlLabel: { id: `${PLUGIN_ID}.settings.link`, defaultMessage: 'Guided Tours' },
      Component: () => import('./pages/SettingsPage'),
      permissions: PERMISSIONS.readTours,
    });
  },

  async registerTrads({ locales }: { locales: string[] }) {
    return Promise.all(
      locales.map(async (locale) => {
        try {
          const { default: data } = (await import(`./translations/${locale}.json`)) as {
            default: Record<string, string>;
          };
          return { data: prefixTranslations(data), locale };
        } catch {
          return { data: {}, locale };
        }
      })
    );
  },
};

export default plugin;
