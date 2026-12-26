import { describe, it, expect } from 'vitest';
import {
  groupRepos,
  filterRepos,
  sortRepos,
  totalDownloads,
  summarize,
  repoId,
  isStale,
  loadData,
  downloadSources,
  additionalDownloads,
  mergeSeries,
  downloadSeries,
  activeCount,
  needsAttention,
  groupCounts,
  filterGroup,
  DEFAULT_GROUP,
} from '../src/lib/data.js';

describe('groupRepos', () => {
  it('groups by the group field, preserving first-seen order', () => {
    const groups = groupRepos([
      { name: 'a', group: 'TYPO3' },
      { name: 'b', group: 'PHP Tools' },
      { name: 'c', group: 'TYPO3' },
    ]);
    expect(groups.map((g) => g.name)).toEqual(['TYPO3', 'PHP Tools']);
    expect(groups[0].repos.map((r) => r.name)).toEqual(['a', 'c']);
  });

  it('falls back to a default group when none is set', () => {
    const groups = groupRepos([{ name: 'a' }]);
    expect(groups[0].name).toBe(DEFAULT_GROUP);
  });

  it('handles empty input', () => {
    expect(groupRepos([])).toEqual([]);
    expect(groupRepos()).toEqual([]);
  });
});

describe('filterRepos', () => {
  const repos = [
    { name: 'typo3-request-profiler', description: 'Profiling', language: 'PHP', group: 'TYPO3' },
    {
      name: 'video-killed-the-radio-star',
      description: 'Retro TV',
      language: 'Svelte',
      group: 'Apps',
    },
  ];

  it('returns everything for an empty query', () => {
    expect(filterRepos(repos, '')).toHaveLength(2);
    expect(filterRepos(repos)).toHaveLength(2);
  });

  it('matches name case-insensitively', () => {
    expect(filterRepos(repos, 'TYPO3').map((r) => r.name)).toEqual(['typo3-request-profiler']);
  });

  it('matches description, language and group', () => {
    expect(filterRepos(repos, 'retro')).toHaveLength(1);
    expect(filterRepos(repos, 'svelte')).toHaveLength(1);
    expect(filterRepos(repos, 'apps')).toHaveLength(1);
  });

  it('returns nothing when there is no match', () => {
    expect(filterRepos(repos, 'zzz')).toEqual([]);
  });
});

describe('totalDownloads', () => {
  it('sums downloads across registries, leaving out the overlapping TER counter', () => {
    const repo = {
      packagist: { total: 100 },
      npm: { total: 50 },
      pypi: { total: 25 },
      ter: { downloads: 10 },
      homebrew: { total: 5 },
    };
    expect(totalDownloads(repo)).toBe(180);
  });

  it('treats missing registries as zero', () => {
    expect(totalDownloads({})).toBe(0);
  });
});

describe('sortRepos', () => {
  const repos = [
    { name: 'b', stars: 5, pushedAt: '2026-01-01', packagist: { total: 10 } },
    { name: 'a', stars: 20, pushedAt: '2026-03-01', packagist: { total: 100 } },
    { name: 'c', stars: 1, pushedAt: '2026-02-01', packagist: { total: 50 } },
  ];

  it('sorts by total downloads descending (default)', () => {
    expect(sortRepos(repos).map((r) => r.name)).toEqual(['a', 'c', 'b']);
  });

  it('sorts by stars descending', () => {
    expect(sortRepos(repos, 'stars').map((r) => r.name)).toEqual(['a', 'b', 'c']);
  });

  it('sorts by last updated descending', () => {
    expect(sortRepos(repos, 'updated').map((r) => r.name)).toEqual(['a', 'c', 'b']);
  });

  it('sorts by name ascending', () => {
    expect(sortRepos(repos, 'name').map((r) => r.name)).toEqual(['a', 'b', 'c']);
  });

  it('does not mutate the input array', () => {
    const copy = [...repos];
    sortRepos(repos, 'name');
    expect(repos).toEqual(copy);
  });

  it('leaves order untouched for an unknown key', () => {
    expect(sortRepos(repos, 'bogus')).toBe(repos);
  });
});

describe('summarize', () => {
  it('aggregates totals across repos', () => {
    const repos = [
      {
        openIssues: 2,
        openPrs: 1,
        stars: 5,
        packagist: { total: 100, monthly: 10 },
        ter: { downloads: 50 },
      },
      { openIssues: 0, openPrs: 3, stars: 1, npm: { total: 20, monthly: 4 } },
      { stars: 0 },
    ];
    expect(summarize(repos)).toEqual({
      repos: 3,
      downloads: 120,
      monthly: 14,
      issues: 2,
      prs: 4,
      stars: 6,
      reposWithIssues: 1,
      reposWithPrs: 2,
    });
  });

  it('returns zeros for an empty list', () => {
    expect(summarize([])).toEqual({
      repos: 0,
      downloads: 0,
      monthly: 0,
      issues: 0,
      prs: 0,
      stars: 0,
      reposWithIssues: 0,
      reposWithPrs: 0,
    });
  });
});

describe('repoId', () => {
  it('tells same-named repos of different owners apart', () => {
    expect(repoId({ owner: 'a', name: 'x' })).not.toBe(repoId({ owner: 'b', name: 'x' }));
    expect(repoId({ name: 'x' })).toBe('x');
  });
});

describe('isStale', () => {
  const now = Date.parse('2026-12-24T10:00:00Z');

  it('compares the payload age against the limit', () => {
    expect(isStale('2026-12-24T09:30:00Z', 3_600_000, now)).toBe(false);
    expect(isStale('2026-12-24T08:59:00Z', 3_600_000, now)).toBe(true);
  });

  it('treats a missing timestamp as stale', () => {
    expect(isStale(undefined, 3_600_000, now)).toBe(true);
  });
});

describe('loadData', () => {
  const fetchOf = (ok, body) => async () => ({
    ok,
    status: ok ? 200 : 404,
    json: async () => body,
  });

  it('requests data.json below the base path', async () => {
    let requested;
    await loadData('/dev-dashboard/', async (url) => {
      requested = url;
      return { ok: true, json: async () => ({ repos: [] }) };
    });
    expect(requested).toBe('/dev-dashboard/data.json');
  });

  it('rejects failed responses and malformed payloads', async () => {
    await expect(loadData('/', fetchOf(false, null))).rejects.toThrow('404');
    await expect(loadData('/', fetchOf(true, { repos: 'nope' }))).rejects.toThrow('Format');
  });
});

describe('download sources and series', () => {
  const repo = {
    packagist: { total: 100, months: { labels: ['2026-10', '2026-11'], values: [4, 6] } },
    ter: { downloads: 50 },
    npm: { total: 20, span: '12 Mon.', months: { labels: ['2026-11', '2026-12'], values: [1, 2] } },
  };

  it('names every registry a repo is published to, with its time span', () => {
    expect(downloadSources(repo)).toEqual(['Packagist', 'npm (12 Mon.)']);
    expect(downloadSources({})).toEqual([]);
  });

  it('keeps TER out of the total and reports it separately', () => {
    // TER partly counts the Composer installs Packagist already reports.
    expect(totalDownloads(repo)).toBe(120);
    expect(additionalDownloads(repo)).toEqual([{ label: 'TER', value: 50 }]);
    expect(additionalDownloads({ packagist: { total: 1 } })).toEqual([]);
  });

  it('adds month series up by label', () => {
    expect(downloadSeries(repo)).toEqual({
      labels: ['2026-10', '2026-11', '2026-12'],
      values: [4, 7, 2],
    });
  });

  it('keeps the newest months and tolerates missing series', () => {
    const series = { labels: ['2026-01', '2026-02', '2026-03'], values: [1, 2, 3] };
    expect(mergeSeries([series, undefined, null], 2)).toEqual({
      labels: ['2026-02', '2026-03'],
      values: [2, 3],
    });
    expect(mergeSeries([])).toEqual({ labels: [], values: [] });
  });
});

describe('activeCount', () => {
  it('counts repos pushed to within the last week', () => {
    const now = Date.parse('2026-12-24T10:00:00Z');
    const repos = [
      { pushedAt: '2026-12-23T10:00:00Z' },
      { pushedAt: '2026-12-10T10:00:00Z' },
      { pushedAt: null },
    ];
    expect(activeCount(repos, now)).toBe(1);
  });
});

describe('needsAttention', () => {
  const repos = [
    { name: 'quiet', openPrs: 0, openIssues: 4 },
    { name: 'backlog', openPrs: 0, openIssues: 9 },
    { name: 'one-pr', openPrs: 1, openIssues: 0 },
    { name: 'three-prs', openPrs: 3, openIssues: 2 },
  ];

  it('lists open PRs first, then issue backlogs, and skips quiet repos', () => {
    expect(needsAttention(repos).map((r) => r.name)).toEqual(['three-prs', 'one-pr', 'backlog']);
  });

  it('respects the limit and leaves the input untouched', () => {
    expect(needsAttention(repos, 1).map((r) => r.name)).toEqual(['three-prs']);
    expect(repos[0].name).toBe('quiet');
  });
});

describe('group filter', () => {
  const repos = [{ name: 'a', group: 'TYPO3' }, { name: 'b' }, { name: 'c', group: 'TYPO3' }];

  it('counts repos per group in first-seen order', () => {
    expect(groupCounts(repos)).toEqual([
      { name: 'TYPO3', count: 2 },
      { name: DEFAULT_GROUP, count: 1 },
    ]);
  });

  it('filters by group and keeps everything without one', () => {
    expect(filterGroup(repos, 'TYPO3').map((r) => r.name)).toEqual(['a', 'c']);
    expect(filterGroup(repos, DEFAULT_GROUP).map((r) => r.name)).toEqual(['b']);
    expect(filterGroup(repos, null)).toBe(repos);
  });
});
