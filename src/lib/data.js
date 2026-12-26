export const DEFAULT_GROUP = 'Sonstige';

/** Bucket repos by their `group`, preserving first-seen group order. (pure) */
export function groupRepos(repos = []) {
  const order = [];
  const buckets = new Map();
  for (const repo of repos) {
    const group = repo.group || DEFAULT_GROUP;
    if (!buckets.has(group)) {
      buckets.set(group, []);
      order.push(group);
    }
    buckets.get(group).push(repo);
  }
  return order.map((name) => ({ name, repos: buckets.get(name) }));
}

/** Case-insensitive filter over name, description, language and group. (pure) */
export function filterRepos(repos = [], query = '') {
  const q = query.trim().toLowerCase();
  if (!q) return repos;
  return repos.filter((repo) =>
    [repo.name, repo.description, repo.language, repo.group]
      .filter(Boolean)
      .some((field) => field.toLowerCase().includes(q)),
  );
}

// Registries in display order. `series` marks the ones that report monthly figures.
// `overlaps` marks a counter that partly contains another registry's downloads: TER
// also counts Composer installs that Packagist already reports, so it is shown next
// to the total, never added to it.
const REGISTRIES = [
  { key: 'packagist', label: 'Packagist', total: 'total', series: true },
  { key: 'ter', label: 'TER', total: 'downloads', overlaps: true },
  { key: 'npm', label: 'npm', total: 'total', series: true },
  { key: 'pypi', label: 'PyPI', total: 'total', series: true },
  { key: 'homebrew', label: 'Homebrew', total: 'total' },
];

const COUNTED = REGISTRIES.filter((r) => !r.overlaps);

/** Sum of a repo's downloads across the registries that do not overlap. (pure) */
export function totalDownloads(repo) {
  return COUNTED.reduce((sum, r) => sum + (repo[r.key]?.[r.total] ?? 0), 0);
}

/** Counters shown beside the total because they overlap with it, e.g. TER. (pure) */
export function additionalDownloads(repo) {
  return REGISTRIES.filter((r) => r.overlaps && repo[r.key]).map((r) => ({
    label: r.label,
    value: repo[r.key][r.total] ?? 0,
  }));
}

/** Sum of the current monthly downloads across registries for a repo. (pure) */
function monthlyDownloads(repo) {
  return REGISTRIES.reduce((sum, r) => sum + (repo[r.key]?.monthly ?? 0), 0);
}

/** Where a repo's counted downloads come from, e.g. ["Packagist", "npm (12 Mon.)"]. (pure) */
export function downloadSources(repo) {
  return COUNTED.filter((r) => repo[r.key]).map((r) =>
    repo[r.key].span ? `${r.label} (${repo[r.key].span})` : r.label,
  );
}

/** Add up { labels, values } month series by label; newest `months` kept. (pure) */
export function mergeSeries(seriesList, months = 12) {
  const totals = new Map();
  for (const series of seriesList) {
    series?.labels?.forEach((label, i) => {
      totals.set(label, (totals.get(label) ?? 0) + (series.values[i] ?? 0));
    });
  }
  const labels = [...totals.keys()].sort().slice(-months);
  return { labels, values: labels.map((label) => totals.get(label)) };
}

/** A repo's monthly downloads across every registry that reports them. (pure) */
export function downloadSeries(repo) {
  return mergeSeries(REGISTRIES.filter((r) => r.series).map((r) => repo[r.key]?.months));
}

/** Headline totals across a list of repos. (pure) */
export function summarize(repos = []) {
  const totals = {
    repos: repos.length,
    downloads: 0,
    monthly: 0,
    issues: 0,
    prs: 0,
    stars: 0,
    reposWithIssues: 0,
    reposWithPrs: 0,
  };
  for (const repo of repos) {
    totals.downloads += totalDownloads(repo);
    totals.monthly += monthlyDownloads(repo);
    if (repo.openIssues > 0) totals.reposWithIssues++;
    if (repo.openPrs > 0) totals.reposWithPrs++;
    totals.issues += repo.openIssues ?? 0;
    totals.prs += repo.openPrs ?? 0;
    totals.stars += repo.stars ?? 0;
  }
  return totals;
}

/** Stable identity of a repo — names alone collide across owners. (pure) */
export function repoId(repo) {
  return repo.owner ? `${repo.owner}/${repo.name}` : repo.name;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** How many repos were pushed to within the last `windowMs`. (pure) */
export function activeCount(repos = [], now = Date.now(), windowMs = WEEK_MS) {
  return repos.filter((repo) => now - Date.parse(repo.pushedAt) < windowMs).length;
}

const ISSUE_BACKLOG = 5;
const byWaitingWork = (a, b) =>
  (b.openPrs ?? 0) - (a.openPrs ?? 0) || (b.openIssues ?? 0) - (a.openIssues ?? 0);

/** Repos that wait for the maintainer: open PRs first, then issue backlogs. (pure) */
export function needsAttention(repos = [], limit = 4) {
  return repos
    .filter((repo) => repo.openPrs > 0 || repo.openIssues >= ISSUE_BACKLOG)
    .sort(byWaitingWork)
    .slice(0, limit);
}

/** Groups with their repo counts, in first-seen order. (pure) */
export function groupCounts(repos = []) {
  return groupRepos(repos).map(({ name, repos: members }) => ({ name, count: members.length }));
}

/** Keep the repos of one group; a falsy group keeps everything. (pure) */
export function filterGroup(repos = [], group = null) {
  return group ? repos.filter((repo) => (repo.group || DEFAULT_GROUP) === group) : repos;
}

export const SORT_OPTIONS = [
  { key: 'downloads', label: 'Downloads' },
  { key: 'prs', label: 'Offene PRs' },
  { key: 'stars', label: 'Stars' },
  { key: 'updated', label: 'Aktualisiert' },
  { key: 'name', label: 'Name' },
];

const byName = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

const SORTERS = {
  downloads: (a, b) => totalDownloads(b) - totalDownloads(a),
  prs: byWaitingWork,
  stars: (a, b) => (b.stars ?? 0) - (a.stars ?? 0),
  updated: (a, b) => new Date(b.pushedAt ?? 0) - new Date(a.pushedAt ?? 0),
  name: (a, b) => byName.compare(a.name, b.name),
};

/** Sort repos by the given key (see SORT_OPTIONS); unknown keys leave order untouched. (pure) */
export function sortRepos(repos = [], sortBy = 'downloads') {
  const sorter = SORTERS[sortBy];
  return sorter ? [...repos].sort(sorter) : repos;
}

/** True once the payload is older than `maxAgeMs` (or carries no usable timestamp). (pure) */
export function isStale(generatedAt, maxAgeMs, now = Date.now()) {
  const then = Date.parse(generatedAt);
  return Number.isNaN(then) || now - then > maxAgeMs;
}

/** Load the generated dashboard payload, base-path aware for GitHub Pages. */
export async function loadData(baseUrl = '/', fetchFn = fetch) {
  const res = await fetchFn(`${baseUrl}data.json`);
  if (!res.ok) throw new Error(`Konnte data.json nicht laden (${res.status})`);
  const data = await res.json();
  if (!Array.isArray(data?.repos)) throw new Error('data.json hat ein unerwartetes Format');
  return data;
}
