/**
 * Config validation. Every value below ends up inside a request URL or a file
 * name, so nothing is used before it has matched an explicit pattern.
 */

// GitHub owner / repo name: word characters, dots and dashes — but never "." or "..".
const SEGMENT = '(?!\\.{1,2}(?:/|$))[\\w.-]+';
const PATTERNS = {
  repo: new RegExp(`^${SEGMENT}/${SEGMENT}$`),
  packagist: /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?\/[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/i,
  npm: /^(?:@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/,
  pypi: /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/i,
};
const MAX_GROUP_LENGTH = 40;

export const DEFAULT_GROUP = 'Sonstige';

function fail(index, message) {
  throw new Error(`Config entry #${index + 1}: ${message}`);
}

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function parseEntry(entry, index) {
  if (!entry || typeof entry !== 'object') fail(index, 'must be an object');
  const { repo, group, logo, packagist, npm, pypi } = entry;

  if (typeof repo !== 'string' || !PATTERNS.repo.test(repo)) {
    fail(index, `invalid repo ${JSON.stringify(repo)} (expected "owner/name")`);
  }
  if (group != null && (typeof group !== 'string' || group.length > MAX_GROUP_LENGTH)) {
    fail(index, `"group" must be a string of at most ${MAX_GROUP_LENGTH} characters`);
  }
  if (
    typeof packagist === 'string'
      ? !PATTERNS.packagist.test(packagist)
      : packagist != null && typeof packagist !== 'boolean'
  ) {
    fail(index, `invalid packagist name ${JSON.stringify(packagist)}`);
  }
  for (const [key, value] of Object.entries({ npm, pypi })) {
    if (value != null && (typeof value !== 'string' || !PATTERNS[key].test(value))) {
      fail(index, `invalid ${key} name ${JSON.stringify(value)}`);
    }
  }
  const logoUrl = logo == null ? null : httpsUrl(logo);
  if (logo != null && !logoUrl) fail(index, '"logo" must be an https:// URL');

  const [owner, name] = repo.split('/');
  return {
    repo,
    owner,
    name,
    group: group?.trim() || DEFAULT_GROUP,
    logo: logoUrl,
    packagist:
      packagist === false ? null : (typeof packagist === 'string' ? packagist : repo).toLowerCase(),
    npm: npm ?? null,
    pypi: pypi ?? null,
  };
}

/** Validate and normalise the raw config array. Throws on the first problem. (pure) */
export function parseConfig(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('Config must be a non-empty JSON array.');
  }
  const entries = raw.map(parseEntry);
  const seen = new Set();
  for (const [index, entry] of entries.entries()) {
    const key = entry.repo.toLowerCase();
    if (seen.has(key)) fail(index, `duplicate repo "${entry.repo}"`);
    seen.add(key);
  }
  return entries;
}
