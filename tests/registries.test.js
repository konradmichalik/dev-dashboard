import { describe, it, expect, vi, afterEach } from 'vitest';
import { monthStart, monthlySeries, terStats } from '../scripts/lib/registries.mjs';
import { retryDelay, mapLimit } from '../scripts/lib/http.mjs';
import { isSafeSvg, logoSlug } from '../scripts/lib/logo.mjs';

afterEach(() => vi.unstubAllGlobals());

const respond = (status, body) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

describe('monthStart', () => {
  it('returns the first of the month, crossing year boundaries', () => {
    expect(monthStart(11, new Date('2026-12-24T09:00:00Z'))).toBe('2026-01-01');
    expect(monthStart(2, new Date('2026-01-31T23:00:00Z'))).toBe('2025-11-01');
  });

  it('is immune to month-length overflow', () => {
    // Date#setMonth would turn 31 March minus one month into 3 March.
    expect(monthStart(1, new Date('2026-03-31T12:00:00Z'))).toBe('2026-02-01');
  });
});

describe('monthlySeries', () => {
  it('sums days into sorted calendar months', () => {
    const series = monthlySeries([
      ['2026-02-01', 5],
      ['2026-01-31', 2],
      ['2026-01-01', 1],
      ['2026-02-15', undefined],
    ]);
    expect(series).toEqual({ labels: ['2026-01', '2026-02'], values: [3, 5] });
  });

  it('keeps only the newest months', () => {
    const pairs = ['2026-01', '2026-02', '2026-03'].map((m) => [`${m}-10`, 1]);
    expect(monthlySeries(pairs, { months: 2 }).labels).toEqual(['2026-02', '2026-03']);
  });

  it('drops the month a lookback window cuts in half', () => {
    const pairs = [
      ['2026-06-27', 4],
      ['2026-07-01', 10],
    ];
    expect(monthlySeries(pairs, { since: '2026-06-27' })).toEqual({
      labels: ['2026-07'],
      values: [10],
    });
    expect(monthlySeries(pairs, { since: '2026-06-01' }).labels).toEqual(['2026-06', '2026-07']);
  });
});

describe('terStats', () => {
  it('returns the counters when the composer name matches', async () => {
    vi.stubGlobal(
      'fetch',
      respond(200, [{ downloads: 900, version_count: 7, meta: { composer_name: 'Acme/Ext' } }]),
    );
    expect(await terStats('ext', 'acme/ext')).toEqual({ downloads: 900, versions: 7 });
  });

  it('ignores a key that belongs to another package', async () => {
    vi.stubGlobal(
      'fetch',
      respond(200, [{ downloads: 900, meta: { composer_name: 'other/ext' } }]),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await terStats('ext', 'acme/ext')).toBeNull();
  });

  it('treats 404 as "not on TER"', async () => {
    vi.stubGlobal('fetch', respond(404, {}));
    expect(await terStats('ext', 'acme/ext')).toBeNull();
  });
});

describe('retryDelay', () => {
  it('backs off exponentially without a Retry-After header', () => {
    expect([1, 2, 3].map((attempt) => retryDelay(null, attempt))).toEqual([500, 1000, 2000]);
  });

  it('honours Retry-After but never waits longer than the cap', () => {
    expect(retryDelay('3', 1)).toBe(3000);
    expect(retryDelay('3600', 1)).toBe(30_000);
  });
});

describe('mapLimit', () => {
  it('preserves order and respects the concurrency cap', async () => {
    let running = 0;
    let peak = 0;
    const result = await mapLimit([30, 10, 20, 5], 2, async (ms) => {
      peak = Math.max(peak, ++running);
      await new Promise((resolve) => setTimeout(resolve, ms));
      running--;
      return ms * 2;
    });
    expect(result).toEqual([60, 20, 40, 10]);
    expect(peak).toBe(2);
  });
});

describe('logo safety', () => {
  it('accepts a plain SVG', () => {
    expect(isSafeSvg('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h8v8z"/></svg>')).toBe(
      true,
    );
  });

  it.each([
    '<svg><script>alert(1)</script></svg>',
    '<svg><SCRIPT href="x.js"/></svg>',
    '<svg onload="alert(1)"></svg>',
    '<svg><a href="javascript:alert(1)">x</a></svg>',
    '<svg><foreignObject><iframe src="//x"/></foreignObject></svg>',
  ])('rejects executable content: %s', (svg) => {
    expect(isSafeSvg(svg)).toBe(false);
  });

  it('builds file names that cannot collide across owners or escape the folder', () => {
    expect(logoSlug('Acme', 'Widget')).toBe('acme--widget');
    expect(logoSlug('other', 'widget')).not.toBe(logoSlug('acme', 'widget'));
    expect(logoSlug('a', '../../x')).not.toContain('/');
  });
});
