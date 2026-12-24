import { describe, it, expect } from 'vitest';
import { buildQuery, extensionKey, toRepo, LOGO_CANDIDATES } from '../scripts/lib/github.mjs';

const entry = { repo: 'acme/widget', owner: 'acme', name: 'widget' };
const node = {
  description: null,
  url: 'https://github.com/acme/widget',
  stargazerCount: 12,
  pushedAt: '2026-12-01T10:00:00Z',
  primaryLanguage: { name: 'PHP' },
  owner: { avatarUrl: 'https://avatars.githubusercontent.com/u/1?s=96' },
  issues: { totalCount: 3 },
  pullRequests: { totalCount: 1 },
  latestRelease: null,
  tags: { nodes: [] },
  composer: null,
};

describe('buildQuery', () => {
  it('passes repo names as variables, never inside the query text', () => {
    const { query, variables } = buildQuery([entry, { owner: 'x', name: 'y"} evil' }]);
    expect(variables).toEqual({ o0: 'acme', n0: 'widget', o1: 'x', n1: 'y"} evil' });
    expect(query).toContain('r1: repository(owner: $o1, name: $n1)');
    expect(query).not.toContain('evil');
  });
});

describe('extensionKey', () => {
  const composer = (key) => JSON.stringify({ extra: { 'typo3/cms': { 'extension-key': key } } });

  it('reads the TYPO3 extension key', () => {
    expect(extensionKey(composer('my_ext'))).toBe('my_ext');
  });

  it('rejects keys that would alter the request path', () => {
    expect(extensionKey(composer('../admin'))).toBeNull();
    expect(extensionKey(composer('a?b=c'))).toBeNull();
    expect(extensionKey(composer(42))).toBeNull();
  });

  it('survives a missing key and broken JSON', () => {
    expect(extensionKey('{}')).toBeNull();
    expect(extensionKey('{ not json')).toBeNull();
  });
});

describe('toRepo', () => {
  it('maps counts and falls back to safe defaults', () => {
    expect(toRepo(node, entry)).toMatchObject({
      description: '',
      language: 'PHP',
      stars: 12,
      openIssues: 3,
      openPrs: 1,
      release: null,
      extensionKey: null,
      repoLogo: null,
      avatar: node.owner.avatarUrl,
    });
  });

  it('prefers the latest release over the newest tag', () => {
    const release = {
      tagName: '2.0.0',
      url: 'https://github.com/acme/widget/releases/tag/2.0.0',
      publishedAt: '2026-11-01T00:00:00Z',
    };
    const repo = toRepo(
      { ...node, latestRelease: release, tags: { nodes: [{ name: '9.9.9' }] } },
      entry,
    );
    expect(repo.release).toEqual({
      tag: '2.0.0',
      url: release.url,
      publishedAt: release.publishedAt,
    });
  });

  it('builds an encoded tag URL when there is no release', () => {
    const repo = toRepo({ ...node, tags: { nodes: [{ name: 'release/1.0' }] } }, entry);
    expect(repo.release).toEqual({
      tag: 'release/1.0',
      url: 'https://github.com/acme/widget/releases/tag/release%2F1.0',
      publishedAt: null,
    });
  });

  it('picks the first logo candidate present in the repo', () => {
    const svg = LOGO_CANDIDATES.indexOf('logo.svg');
    const png = LOGO_CANDIDATES.indexOf('icon.png');
    const repo = toRepo(
      { ...node, [`logo${png}`]: { __typename: 'Blob' }, [`logo${svg}`]: { __typename: 'Blob' } },
      entry,
    );
    expect(repo.repoLogo).toBe('https://raw.githubusercontent.com/acme/widget/HEAD/logo.svg');
  });
});
