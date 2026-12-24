import { describe, it, expect } from 'vitest';
import { compactNumber, relativeTime, formatPercent, freshness } from '../src/lib/format.js';

describe('compactNumber', () => {
  it('keeps numbers below 1000 verbatim', () => {
    expect(compactNumber(0)).toBe('0');
    expect(compactNumber(999)).toBe('999');
  });

  it('abbreviates thousands and millions', () => {
    expect(compactNumber(1234)).toBe('1.2k');
    expect(compactNumber(1000)).toBe('1k');
    expect(compactNumber(26919)).toBe('26.9k');
    expect(compactNumber(1_000_000)).toBe('1M');
  });

  it('handles missing values', () => {
    expect(compactNumber(null)).toBe('–');
    expect(compactNumber(NaN)).toBe('–');
  });
});

describe('relativeTime', () => {
  const now = new Date('2026-06-22T12:00:00Z');

  it('formats days in German', () => {
    expect(relativeTime('2026-06-20T12:00:00Z', now)).toBe('vor 2 Tagen');
  });

  it('formats hours', () => {
    expect(relativeTime('2026-06-22T09:00:00Z', now)).toBe('vor 3 Stunden');
  });

  it('supports the short style', () => {
    expect(relativeTime('2026-06-22T09:00:00Z', now, 'short')).toBe('vor 3 Std.');
  });

  it('handles missing/invalid input', () => {
    expect(relativeTime(null, now)).toBe('–');
    expect(relativeTime('not-a-date', now)).toBe('–');
  });
});

describe('formatPercent', () => {
  it('adds sign', () => {
    expect(formatPercent(12)).toBe('+12%');
    expect(formatPercent(-5)).toBe('−5%');
    expect(formatPercent(0)).toBe('0%');
  });

  it('handles missing values', () => {
    expect(formatPercent(null)).toBe('–');
  });
});

describe('freshness', () => {
  const now = new Date('2026-06-22T12:00:00Z');

  it('buckets by age', () => {
    expect(freshness('2026-06-22T02:00:00Z', now)).toBe('hot');
    expect(freshness('2026-06-18T12:00:00Z', now)).toBe('fresh');
    expect(freshness('2026-06-01T12:00:00Z', now)).toBe('recent');
    expect(freshness('2026-01-01T12:00:00Z', now)).toBe('stale');
  });

  it('treats missing/invalid input as stale', () => {
    expect(freshness(null, now)).toBe('stale');
    expect(freshness('nope', now)).toBe('stale');
  });
});

describe('formatNumber / monthLabel', () => {
  it('groups thousands the German way', async () => {
    const { formatNumber } = await import('../src/lib/format.js');
    expect(formatNumber(1234567)).toBe('1.234.567');
    expect(formatNumber(null)).toBe('–');
  });

  it('labels a YYYY-MM month without timezone drift', async () => {
    const { monthLabel } = await import('../src/lib/format.js');
    expect(monthLabel('2026-03')).toBe('März 2026');
    expect(monthLabel('2026-01', 'short')).toMatch(/^Jan\.? 26$/);
    expect(monthLabel(undefined)).toBe('');
  });
});

describe('versionLabel', () => {
  it('prefixes bare version numbers only', async () => {
    const { versionLabel } = await import('../src/lib/format.js');
    expect(versionLabel('3.2.1')).toBe('v3.2.1');
    expect(versionLabel('v3.2.1')).toBe('v3.2.1');
    expect(versionLabel('release-1')).toBe('release-1');
    expect(versionLabel(undefined)).toBeNull();
  });
});
