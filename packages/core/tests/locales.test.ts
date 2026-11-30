import { afterEach, describe, expect, it } from 'vitest';
import { createGrid, DEFAULT_LOCALE_TEXT, type LocaleTextKey } from '../src/index.js';
import { de, es, fr, nl } from '../src/locales.js';

const LOCALES = { nl, de, fr, es };
const KEYS = Object.keys(DEFAULT_LOCALE_TEXT).sort() as LocaleTextKey[];

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Sample values for every placeholder the English text of a key uses. */
function sampleParams(key: LocaleTextKey, count: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const name of placeholders(DEFAULT_LOCALE_TEXT[key])) {
    params[name!] = ['count', 'total', 'filtered', 'skipped'].includes(name!) ? count : `<${name}>`;
  }
  return params;
}

let hosts: HTMLElement[] = [];
afterEach(() => {
  for (const h of hosts) h.remove();
  hosts = [];
});

describe.each(Object.entries(LOCALES))('locale %s', (_name, locale) => {
  it('has exactly the keys of the English defaults', () => {
    expect(Object.keys(locale).sort()).toEqual(KEYS);
  });

  it('uses the same placeholders as English, and fills them all', () => {
    for (const key of KEYS) {
      const value = locale[key];
      for (const count of ['1', '5']) {
        const params = sampleParams(key, count);
        const text =
          typeof value === 'function'
            ? value(params)
            : value.replace(/\{(\w+)\}/g, (_m, n: string) => params[n] ?? `{${n}}`);
        expect(text, `${key} leaves a placeholder`).not.toMatch(/\{\w+\}/);
        for (const [name, sample] of Object.entries(params)) {
          expect(text, `${key} drops {${name}}`).toContain(sample);
        }
      }
      if (typeof value === 'string') {
        expect(placeholders(value), key).toEqual(placeholders(DEFAULT_LOCALE_TEXT[key]));
      }
    }
  });

  it('is not just English', () => {
    const same = KEYS.filter((k) => locale[k] === DEFAULT_LOCALE_TEXT[k]);
    expect(same.length).toBeLessThan(KEYS.length / 5);
  });
});

describe('plural forms', () => {
  const rows = (l: (typeof LOCALES)[keyof typeof LOCALES], count: string) =>
    (l.rowCount as (p: Record<string, string>) => string)({ count });

  it('picks singular and plural by the count', () => {
    expect(rows(nl, '1')).toBe('1 rij');
    expect(rows(nl, '2')).toBe('2 rijen');
    expect(rows(nl, '1,234')).toBe('1,234 rijen');
    expect(rows(de, '1')).toBe('1 Zeile');
    expect(rows(es, '3')).toBe('3 filas');
  });

  it('French uses the singular for 0 and 1', () => {
    expect(rows(fr, '0')).toBe('0 ligne');
    expect(rows(fr, '1')).toBe('1 ligne');
    expect(rows(fr, '2')).toBe('2 lignes');
  });
});

describe('in a grid', () => {
  it('shows Dutch text with the right plural', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    hosts.push(el);
    const api = createGrid(el, {
      rowData: [{ a: 1 }],
      columnDefs: [{ field: 'a', filter: 'text' }],
      columnChooser: true,
      globalSearch: true,
      localeText: nl,
    });
    expect(el.querySelector('.ya-column-chooser-btn')!.textContent).toBe('Kolommen');
    expect(el.querySelector('.ya-result-count')!.textContent).toBe('1 rij');
    expect(el.querySelector<HTMLInputElement>('.ya-search-input')!.placeholder).toBe(
      'Zoeken in alle kolommen…',
    );
    api.updateOptions({ rowData: [{ a: 1 }, { a: 2 }] });
    expect(el.querySelector('.ya-result-count')!.textContent).toBe('2 rijen');
    api.updateOptions({ localeText: { ...de, columns: 'Felder' } });
    expect(el.querySelector('.ya-column-chooser-btn')!.textContent).toBe('Felder');
    expect(el.querySelector('.ya-result-count')!.textContent).toBe('2 Zeilen');
  });
});
