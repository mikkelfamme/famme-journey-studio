import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import da from './locales/da.json';

// Every source file as text, collected by Vite at test time (no Node APIs needed).
const sources = import.meta.glob(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('locales', () => {
  const english = en as Record<string, string>;
  const danish = da as Record<string, string>;

  it('has a Danish text for every English key', () => {
    expect(Object.keys(english).filter(key => !(key in danish))).toEqual([]);
  });

  it('defines every static key used in the source', () => {
    const used = new Set<string>();
    expect(Object.keys(sources).length).toBeGreaterThan(40);
    for (const text of Object.values(sources)) {
      for (const match of text.matchAll(/\b(?:t|tf|tr)\(\s*'([a-zA-Z][\w.-]*)'/g)) used.add(match[1]);
    }
    expect([...used].filter(key => !(key in english)).sort()).toEqual([]);
  });

  it('keeps the same placeholders in both languages', () => {
    const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(',');
    const mismatched = Object.keys(english).filter(key => key in danish && placeholders(english[key]) !== placeholders(danish[key]));
    expect(mismatched).toEqual([]);
  });
});
