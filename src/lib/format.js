const TIERS = ['', 'k', 'M', 'B'];

/** 1234 -> "1.2k". Numbers below 1000 stay verbatim. (pure) */
export function compactNumber(n) {
  if (n == null || Number.isNaN(n)) return '–';
  const abs = Math.abs(n);
  if (abs < 1000) return String(n);
  const tier = Math.min(Math.floor(Math.log10(abs) / 3), TIERS.length - 1);
  const scaled = n / 1000 ** tier;
  const rounded = Math.abs(scaled) >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10;
  return `${rounded}${TIERS[tier]}`;
}

const UNITS = [
  { limit: 60, unit: 'second', span: 1 },
  { limit: 3600, unit: 'minute', span: 60 },
  { limit: 86400, unit: 'hour', span: 3600 },
  { limit: 86400 * 7, unit: 'day', span: 86400 },
  { limit: 86400 * 30, unit: 'week', span: 86400 * 7 },
  { limit: 86400 * 365, unit: 'month', span: 86400 * 30 },
  { limit: Infinity, unit: 'year', span: 86400 * 365 },
];

// Intl formatters are costly to construct and every card needs several: build each once.
const RELATIVE = {
  long: new Intl.RelativeTimeFormat('de', { numeric: 'always', style: 'long' }),
  short: new Intl.RelativeTimeFormat('de', { numeric: 'always', style: 'short' }),
};
const NUMBER = new Intl.NumberFormat('de-DE');
const MONTH = {
  long: new Intl.DateTimeFormat('de', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
  short: new Intl.DateTimeFormat('de', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
};

/** 1234567 -> "1.234.567". (pure) */
export function formatNumber(n) {
  return n == null || Number.isNaN(n) ? '–' : NUMBER.format(n);
}

/** "2026-03" -> "März 2026" (long) or "Mär 26" (short). (pure) */
export function monthLabel(yearMonth, style = 'long') {
  const [year, month] = (yearMonth ?? '').split('-').map(Number);
  if (!year || !month) return '';
  return MONTH[style].format(new Date(Date.UTC(year, month - 1, 1)));
}

/** Localized "vor 3 Tagen" relative time. `now` is injectable for testing. (pure) */
export function relativeTime(iso, now = new Date(), style = 'long') {
  if (!iso) return '–';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '–';
  const nowMs = now instanceof Date ? now.getTime() : now;
  const diffSec = (nowMs - then) / 1000;
  const abs = Math.abs(diffSec);
  const { unit, span } = UNITS.find((u) => abs < u.limit) ?? UNITS[UNITS.length - 1];
  return (RELATIVE[style] ?? RELATIVE.long).format(Math.round(-diffSec / span), unit);
}

/** Signed percentage like "+12%" / "−5%" (true minus sign). (pure) */
export function formatPercent(n) {
  if (n == null || Number.isNaN(n)) return '–';
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${sign}${Math.abs(Math.round(n))}%`;
}

const FRESHNESS = [
  { limit: 86400, level: 'hot' },
  { limit: 86400 * 7, level: 'fresh' },
  { limit: 86400 * 30, level: 'recent' },
];

/** Activity bucket of a timestamp: 'hot' | 'fresh' | 'recent' | 'stale'. (pure) */
export function freshness(iso, now = new Date()) {
  const then = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(then)) return 'stale';
  const nowMs = now instanceof Date ? now.getTime() : now;
  const age = (nowMs - then) / 1000;
  return FRESHNESS.find((f) => age < f.limit)?.level ?? 'stale';
}

/** Release tag for display: "3.2.1" -> "v3.2.1"; tags with their own prefix stay as is. (pure) */
export function versionLabel(tag) {
  return tag ? tag.replace(/^(?=\d)/, 'v') : null;
}
