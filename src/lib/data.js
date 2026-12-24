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

/** Sum of downloads across all registries for a repo. (pure) */
export function totalDownloads(repo) {
  return (
    (repo.packagist?.total ?? 0) +
    (repo.npm?.total ?? 0) +
    (repo.pypi?.total ?? 0) +
    (repo.ter?.downloads ?? 0) +
    (repo.homebrew?.total ?? 0)
  );
}

/** Sum of the current monthly downloads across registries for a repo. (pure) */
function monthlyDownloads(repo) {
  return (repo.packagist?.monthly ?? 0) + (repo.npm?.monthly ?? 0) + (repo.pypi?.monthly ?? 0);
}

/** Headline totals across a list of repos. (pure) */
export function summarize(repos = []) {
  const totals = { repos: repos.length, downloads: 0, monthly: 0, issues: 0, prs: 0, stars: 0 };
  for (const repo of repos) {
    totals.downloads += totalDownloads(repo);
    totals.monthly += monthlyDownloads(repo);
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

export const SORT_OPTIONS = [
  { key: 'downloads', label: 'Downloads' },
  { key: 'stars', label: 'Stars' },
  { key: 'updated', label: 'Aktualisiert' },
  { key: 'name', label: 'Name' },
];

const byName = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });

const SORTERS = {
  downloads: (a, b) => totalDownloads(b) - totalDownloads(a),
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
