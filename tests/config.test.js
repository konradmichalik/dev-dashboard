import { describe, it, expect } from 'vitest';
import { parseConfig, DEFAULT_GROUP } from '../scripts/lib/config.mjs';

describe('parseConfig', () => {
  it('normalises a minimal entry', () => {
    expect(parseConfig([{ repo: 'Owner/My-Repo' }])).toEqual([
      {
        repo: 'Owner/My-Repo',
        owner: 'Owner',
        name: 'My-Repo',
        group: DEFAULT_GROUP,
        logo: null,
        packagist: 'owner/my-repo',
        npm: null,
        pypi: null,
      },
    ]);
  });

  it('keeps explicit registries and lets packagist be switched off', () => {
    const [entry] = parseConfig([
      {
        repo: 'a/b',
        group: ' Apps ',
        packagist: false,
        npm: '@scope/pkg',
        pypi: 'db_sync_tool-kmi',
      },
    ]);
    expect(entry).toMatchObject({
      group: 'Apps',
      packagist: null,
      npm: '@scope/pkg',
      pypi: 'db_sync_tool-kmi',
    });
  });

  it('accepts dotted and underscored GitHub names', () => {
    expect(() => parseConfig([{ repo: 'my_org/.github' }])).not.toThrow();
  });

  it.each([
    ['empty list', []],
    ['not a list', { repo: 'a/b' }],
    ['missing owner', [{ repo: 'name-only' }]],
    ['extra path segment', [{ repo: 'a/b/c' }]],
    ['path traversal', [{ repo: '../etc' }]],
    ['dot segment', [{ repo: 'a/..' }]],
    ['query injection', [{ repo: 'a/b?per_page=100' }]],
    ['whitespace', [{ repo: 'a/b c' }]],
    ['packagist traversal', [{ repo: 'a/b', packagist: '../../x' }]],
    ['npm traversal', [{ repo: 'a/b', npm: '../x' }]],
    ['pypi with slash', [{ repo: 'a/b', pypi: 'x/y' }]],
    ['http logo', [{ repo: 'a/b', logo: 'http://example.com/logo.svg' }]],
    ['file logo', [{ repo: 'a/b', logo: 'file:///etc/passwd' }]],
    ['duplicate repo', [{ repo: 'a/b' }, { repo: 'A/B' }]],
  ])('rejects %s', (_, raw) => {
    expect(() => parseConfig(raw)).toThrow();
  });
});
