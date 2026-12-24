#!/usr/bin/env node
/**
 * fetch-data.mjs — build the dashboard payload public/data.json from a curated
 * repo list: GitHub (one GraphQL query), the package registries (downloads +
 * monthly series), and each project's logo, self-hosted in public/logos/.
 *
 * Config source (first match wins):
 *   1. env REPOS_CONFIG  — JSON string (used in CI, kept in a GitHub Secret)
 *   2. ./repos.json      — local, gitignored, for dev runs
 * Format is documented in repos.example.json. Each entry:
 *   { "repo": "owner/name", "group"?: string, "logo"?: url,
 *     "packagist"?: "vendor/name" | false, "npm"?: "pkg", "pypi"?: "pkg" }
 * TER (TYPO3) is auto-detected from composer.json; Homebrew from the tap feed.
 *
 * GITHUB_TOKEN is required (GraphQL has no anonymous access). Actions provides
 * it; locally use `GITHUB_TOKEN=$(gh auth token)`. Public read access suffices.
 */

import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { parseConfig } from './lib/config.mjs';
import { fetchRepos } from './lib/github.mjs';
import { mapLimit } from './lib/http.mjs';
import { logoSlug, saveLogo } from './lib/logo.mjs';
import { homebrewStats, npmStats, packagist, pypiStats, terStats } from './lib/registries.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOGO_DIR = join(ROOT, 'public', 'logos');
const OUT = join(ROOT, 'public', 'data.json');
const CONCURRENCY = 6;
// Below this share of resolved repos the run counts as an outage: fail, and
// let the previous deployment stay online instead of publishing a gutted page.
const MIN_SUCCESS_RATIO = 0.5;

async function loadConfig() {
  if (process.env.REPOS_CONFIG) {
    try {
      return JSON.parse(process.env.REPOS_CONFIG);
    } catch (err) {
      throw new Error(`REPOS_CONFIG is not valid JSON: ${err.message}`, { cause: err });
    }
  }
  try {
    return JSON.parse(await readFile(join(ROOT, 'repos.json'), 'utf8'));
  } catch (err) {
    throw new Error(
      'No usable config. Set REPOS_CONFIG or create ./repos.json (see repos.example.json).',
      { cause: err },
    );
  }
}

/** A failing registry costs that one figure, never the whole repo. */
async function optional(label, task) {
  try {
    return await task();
  } catch (err) {
    console.warn(`  ⚠ ${label}: ${err.message}`);
    return null;
  }
}

async function buildRepo(entry, gh, homebrew) {
  const { extensionKey, repoLogo, avatar, ...meta } = gh;
  const [pkg, ter, npm, pypi, logo] = await Promise.all([
    entry.packagist && optional(`packagist ${entry.packagist}`, () => packagist(entry.packagist)),
    entry.packagist &&
      extensionKey &&
      optional(`TER ${extensionKey}`, () => terStats(extensionKey, entry.packagist)),
    entry.npm && optional(`npm ${entry.npm}`, () => npmStats(entry.npm)),
    entry.pypi && optional(`pypi ${entry.pypi}`, () => pypiStats(entry.pypi)),
    saveLogo(LOGO_DIR, logoSlug(entry.owner, entry.name), [entry.logo, repoLogo, avatar]),
  ]);

  return {
    name: entry.name,
    owner: entry.owner,
    group: entry.group,
    ...meta,
    logo,
    packagist: pkg || null,
    ter: ter || null,
    npm: npm || null,
    pypi: pypi || null,
    homebrew: homebrew.get(entry.repo) ?? null,
  };
}

async function main() {
  const config = parseConfig(await loadConfig());
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is not set (locally: GITHUB_TOKEN=$(gh auth token)).');

  await rm(LOGO_DIR, { recursive: true, force: true });
  await mkdir(LOGO_DIR, { recursive: true });

  const [github, homebrew] = await Promise.all([
    fetchRepos(config, token),
    optional('homebrew', homebrewStats).then((map) => map ?? new Map()),
  ]);

  const known = config.filter((entry) => github.has(entry.repo));
  const repos = await mapLimit(known, CONCURRENCY, (entry) => {
    console.log(`• ${entry.repo}`);
    return buildRepo(entry, github.get(entry.repo), homebrew);
  });

  if (repos.length < config.length * MIN_SUCCESS_RATIO) {
    throw new Error(`Only ${repos.length}/${config.length} repos resolved — not publishing.`);
  }

  await writeFile(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), repos }));
  console.log(`\n✓ Wrote ${repos.length}/${config.length} repos → public/data.json`);
}

main().catch((err) => {
  console.error(`✗ ${err.message}`);
  process.exit(1);
});
