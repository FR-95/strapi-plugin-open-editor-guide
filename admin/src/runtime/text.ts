import type { LocalizedText } from './types';

const languageOf = (locale: string) => locale.split('-')[0].toLowerCase();

/** Text in the admin locale, else in its language (de for de-CH), else English, else the first one. */
export const localize = (text: LocalizedText | undefined, locale: string): string | undefined => {
  if (!text) {
    return undefined;
  }
  const language = languageOf(locale);
  return (
    text[locale] ??
    text[language] ??
    Object.entries(text).find(([key]) => languageOf(key) === language)?.[1] ??
    text.en ??
    Object.values(text)[0]
  );
};
