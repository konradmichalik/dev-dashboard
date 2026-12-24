/** Download statistics from Packagist, npm, PyPI, TER and the Homebrew tap. */

import { getJson, HttpError } from './http.mjs';

const TER_API = 'https://extensions.typo3.org/api/v1/extension';
const HOMEBREW_URL = 'https://konradmichalik.github.io/homebrew-tap/downloads.json';
const MONTHS = 12;
const PYPI_WINDOW_DAYS = 180; // pypistats keeps no more than this

const isoDay = (date) => date.toISOString().slice(0, 10);

/** First day (UTC) of the month `monthsBack` months before `now`, as YYYY-MM-DD. (pure) */
export function monthStart(monthsBack, now = new Date()) {
  return isoDay(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, 1)));
}

/**
 * Bucket [day, count] pairs into calendar months, newest `months` kept.
 * `since` marks where a fixed lookback window starts: a window that opens
 * mid-month yields a truncated first month, which would read as a slump in the
 * graph, so that bucket is dropped. (pure)
 */
export function monthlySeries(pairs, { months = MONTHS, since = null } = {}) {
  const buckets = new Map();
  for (const [day, count] of pairs) {
    const month = day.slice(0, 7);
    buckets.set(month, (buckets.get(month) ?? 0) + (count ?? 0));
  }
  if (since && !since.endsWith('-01')) buckets.delete(since.slice(0, 7));
  const labels = [...buckets.keys()].sort().slice(-months);
  return { labels, values: labels.map((label) => buckets.get(label)) };
}

export async function packagist(pkg) {
  // average=daily returns real per-day counts (average=monthly would be the
  // per-day *average* of each month). Starting on the 1st keeps every bucket whole.
  const from = monthStart(MONTHS - 1);
  const [detail, stats] = await Promise.all([
    getJson(`https://packagist.org/packages/${pkg}.json`),
    getJson(`https://packagist.org/packages/${pkg}/stats/all.json?average=daily&from=${from}`),
  ]);
  const downloads = detail.package?.downloads ?? {};
  const series = stats.values?.[pkg] ?? Object.values(stats.values ?? {})[0] ?? [];
  return {
    name: pkg,
    total: downloads.total ?? 0,
    monthly: downloads.monthly ?? 0,
    daily: downloads.daily ?? 0,
    months: monthlySeries((stats.labels ?? []).map((day, i) => [day, series[i]])),
  };
}

/** npm has no all-time counter: `total` covers the 12 months of the graph. */
export async function npmStats(pkg, now = new Date()) {
  const range = `${monthStart(MONTHS - 1, now)}:${isoDay(now)}`;
  const [point, series] = await Promise.all([
    getJson(`https://api.npmjs.org/downloads/point/last-month/${pkg}`),
    getJson(`https://api.npmjs.org/downloads/range/${range}/${pkg}`),
  ]);
  const days = series.downloads ?? [];
  return {
    total: days.reduce((sum, d) => sum + d.downloads, 0),
    span: '12 Mon.',
    monthly: point.downloads ?? 0,
    months: monthlySeries(days.map((d) => [d.day, d.downloads])),
  };
}

/** PyPI via pypistats, mirrors excluded: `total` covers the last 180 days only. */
export async function pypiStats(pkg, now = new Date()) {
  const [recent, overall] = await Promise.all([
    getJson(`https://pypistats.org/api/packages/${pkg}/recent`),
    getJson(`https://pypistats.org/api/packages/${pkg}/overall?mirrors=false`),
  ]);
  const days = (overall.data ?? []).filter((d) => d.category === 'without_mirrors');
  const since = isoDay(new Date(now.getTime() - PYPI_WINDOW_DAYS * 86_400_000));
  return {
    total: days.reduce((sum, d) => sum + d.downloads, 0),
    span: `${PYPI_WINDOW_DAYS} Tage`,
    monthly: recent.data?.last_month ?? 0,
    months: monthlySeries(
      days.map((d) => [d.date, d.downloads]),
      { since },
    ),
  };
}

/**
 * TYPO3 Extension Repository download count, or null if the ext isn't on TER.
 * Extension keys are global on TER — a fork can carry a key already owned by an
 * unrelated extension. Cross-check TER's composer name against ours and bail if
 * they disagree, so we don't attribute someone else's downloads to this repo.
 */
export async function terStats(key, expectedPackage) {
  let data;
  try {
    data = await getJson(`${TER_API}/${key}`);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) return null; // not published to TER
    throw err;
  }
  const ext = Array.isArray(data) ? data[0] : data;
  if (!ext) return null;
  const owner = ext.meta?.composer_name;
  if (owner && owner.toLowerCase() !== expectedPackage.toLowerCase()) {
    console.warn(`  ⚠ TER key "${key}" belongs to ${owner}, not ${expectedPackage} — skipping`);
    return null;
  }
  return { downloads: ext.downloads ?? 0, versions: ext.version_count ?? 0 };
}

/** Homebrew tap download counts, keyed by "owner/repo". */
export async function homebrewStats() {
  const data = await getJson(HOMEBREW_URL);
  return new Map(
    (data.packages ?? []).map((p) => [
      p.repo,
      {
        total: p.downloads_total ?? 0,
        install: p.downloads_install ?? 0,
        releases: p.releases ?? 0,
      },
    ]),
  );
}
