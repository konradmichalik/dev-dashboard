/**
 * GitHub data via one GraphQL request per chunk of repos instead of ~15 REST
 * calls per repo. Besides being faster this drops the search endpoint (30
 * requests/minute), whose rate limit silently folded PRs into the issue count.
 */

import { getJson } from './http.mjs';

const ENDPOINT = 'https://api.github.com/graphql';
const CHUNK_SIZE = 20;

// Common in-repo logo locations, SVG preferred. TYPO3 extensions ship an
// Extension icon; other projects keep a logo under docs/art/assets; most plain
// PHP packages ship a root-level icon.png.
export const LOGO_CANDIDATES = [
  'Resources/Public/Icons/Extension.svg',
  'ext_icon.svg',
  'docs/logo.svg',
  'art/logo.svg',
  'assets/logo.svg',
  '.github/logo.svg',
  'logo.svg',
  'Resources/Public/Icons/Extension.png',
  'ext_icon.png',
  'ext_icon.gif',
  'icon.png',
];

const REPO_FRAGMENT = `
fragment RepoFields on Repository {
  description
  url
  stargazerCount
  pushedAt
  primaryLanguage { name }
  owner { avatarUrl(size: 96) }
  issues(states: OPEN) { totalCount }
  pullRequests(states: OPEN) { totalCount }
  latestRelease { tagName url publishedAt }
  tags: refs(refPrefix: "refs/tags/", first: 1, orderBy: { field: TAG_COMMIT_DATE, direction: DESC }) {
    nodes { name }
  }
  composer: object(expression: "HEAD:composer.json") { ... on Blob { text } }
${LOGO_CANDIDATES.map((path, i) => `  logo${i}: object(expression: "HEAD:${path}") { __typename }`).join('\n')}
}`;

/** Query + variables for a chunk of repos. Names travel as variables, never inline. (pure) */
export function buildQuery(entries) {
  const declarations = entries.map((_, i) => `$o${i}: String!, $n${i}: String!`).join(', ');
  const selections = entries
    .map((_, i) => `  r${i}: repository(owner: $o${i}, name: $n${i}) { ...RepoFields }`)
    .join('\n');
  const variables = Object.fromEntries(
    entries.flatMap((entry, i) => [
      [`o${i}`, entry.owner],
      [`n${i}`, entry.name],
    ]),
  );
  return { query: `query (${declarations}) {\n${selections}\n}\n${REPO_FRAGMENT}`, variables };
}

/** TYPO3 extension key from a composer.json string, or null. (pure) */
export function extensionKey(composerText) {
  try {
    const key = JSON.parse(composerText).extra?.['typo3/cms']?.['extension-key'];
    // The key becomes a URL segment and originates from repo content: allow-list it.
    return typeof key === 'string' && /^[a-z0-9_]+$/.test(key) ? key : null;
  } catch {
    return null;
  }
}

/** Map a GraphQL repository node to the dashboard's shape. (pure) */
export function toRepo(node, { owner, name }) {
  const tag = node.tags?.nodes?.[0]?.name;
  const release = node.latestRelease
    ? {
        tag: node.latestRelease.tagName,
        url: node.latestRelease.url,
        publishedAt: node.latestRelease.publishedAt,
      }
    : tag
      ? { tag, url: `${node.url}/releases/tag/${encodeURIComponent(tag)}`, publishedAt: null }
      : null;
  const logoPath = LOGO_CANDIDATES.find((_, i) => node[`logo${i}`]);

  return {
    description: node.description || '',
    language: node.primaryLanguage?.name ?? null,
    url: node.url,
    stars: node.stargazerCount ?? 0,
    pushedAt: node.pushedAt,
    openIssues: node.issues?.totalCount ?? 0,
    openPrs: node.pullRequests?.totalCount ?? 0,
    release,
    extensionKey: node.composer?.text ? extensionKey(node.composer.text) : null,
    repoLogo: logoPath
      ? `https://raw.githubusercontent.com/${owner}/${name}/HEAD/${logoPath}`
      : null,
    avatar: node.owner?.avatarUrl ?? null,
  };
}

async function fetchChunk(entries, token) {
  const json = await getJson(ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(buildQuery(entries)),
  });
  if (!json.data) {
    throw new Error(`GitHub GraphQL: ${json.errors?.[0]?.message ?? 'empty response'}`);
  }
  return entries.map((entry, i) => {
    const node = json.data[`r${i}`];
    if (node) return [entry.repo, toRepo(node, entry)];
    const reason = json.errors?.find((e) => e.path?.[0] === `r${i}`)?.message ?? 'not found';
    console.warn(`  ⚠ skipped ${entry.repo}: ${reason}`);
    return null;
  });
}

/** Map of "owner/name" → repo data for every entry GitHub knows about. */
export async function fetchRepos(entries, token) {
  const pairs = [];
  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    pairs.push(...(await fetchChunk(entries.slice(i, i + CHUNK_SIZE), token)));
  }
  return new Map(pairs.filter(Boolean));
}
