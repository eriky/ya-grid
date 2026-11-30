/**
 * Ready-made translations of the grid's built-in text, for the `localeText` option:
 *
 * ```ts
 * import { nl } from '@stramien/core/locales';
 * createGrid(el, { localeText: nl });
 * ```
 *
 * Spread one to change a few texts: `{ ...nl, columns: 'Velden' }`.
 */

export { plural } from './i18n/locale-text.js';
export { de } from './locales/de.js';
export { es } from './locales/es.js';
export { fr } from './locales/fr.js';
export { nl } from './locales/nl.js';
