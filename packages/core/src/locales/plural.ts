import { formatLocaleText, type LocaleTextParams } from '../i18n/locale-text.js';

/**
 * A locale text that picks the singular or plural template by a count placeholder (the grid
 * passes counts already formatted, e.g. `'1'` or `'1,234'`). `singularFor` lists the counts
 * that take the singular form (French also uses it for 0).
 */
export function plural(
  singular: string,
  pluralForm: string,
  countKey = 'count',
  singularFor: readonly string[] = ['1'],
): (params: LocaleTextParams) => string {
  return (params) =>
    formatLocaleText(
      singularFor.includes(String(params[countKey])) ? singular : pluralForm,
      params,
    );
}
