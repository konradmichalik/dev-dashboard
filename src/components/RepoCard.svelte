<script>
  import { compactNumber, relativeTime, freshness } from '../lib/format.js';
  import DownloadStats from './DownloadStats.svelte';

  let { repo } = $props();

  const base = import.meta.env.BASE_URL;
  const REGISTRIES = [
    { key: 'packagist', label: 'Packagist' },
    { key: 'npm', label: 'npm' },
    { key: 'pypi', label: 'PyPI' },
  ];
  const FRESH_LABEL = {
    hot: 'heute aktiv',
    fresh: 'diese Woche aktiv',
    recent: 'diesen Monat aktiv',
    stale: 'länger inaktiv',
  };

  const fresh = $derived(freshness(repo.pushedAt));
  const version = $derived(repo.release?.tag?.replace(/^(?=\d)/, 'v') ?? null);
  const stats = $derived([
    { path: 'issues', label: 'Issues', value: repo.openIssues },
    { path: 'pulls', label: 'PRs', value: repo.openPrs, hot: true },
    { path: 'stargazers', label: 'Stars', value: repo.stars, icon: '★' },
  ]);
  const registries = $derived(REGISTRIES.filter((r) => repo[r.key]));
  const terNote = $derived(
    repo.ter ? `TER ${compactNumber(repo.ter.downloads)} · ${repo.ter.versions} Versionen` : null,
  );

  // Feeds the cursor-following spotlight in the card background. Pointer events
  // outpace the display, so measure and write at most once per frame.
  let frame = 0;
  const onPointerMove = ({ currentTarget: card, clientX, clientY }) => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${clientX - box.left}px`);
      card.style.setProperty('--my', `${clientY - box.top}px`);
    });
  };
</script>

<article class="card" onpointermove={onPointerMove}>
  <header class="card__head">
    {#if repo.logo}
      <img
        class="card__logo"
        src={base + repo.logo}
        alt=""
        loading="lazy"
        decoding="async"
        width="40"
        height="40"
      />
    {:else}
      <div class="card__logo card__logo--ph" aria-hidden="true">
        {repo.name.charAt(0).toUpperCase()}
      </div>
    {/if}
    <div class="card__title">
      <h3>
        <a href={repo.url} target="_blank" rel="noopener noreferrer">{repo.name}</a>
      </h3>
      <div class="card__sub">
        {#if repo.language}<span class="card__lang">{repo.language}</span>{/if}
        {#if version}
          <a
            class="card__version"
            href={repo.release.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Neueste Version, veröffentlicht {relativeTime(repo.release.publishedAt)}"
          >
            {version}
          </a>
        {/if}
        <span class="fresh fresh--{fresh}" title="Letzter Push {relativeTime(repo.pushedAt)}">
          <span class="fresh__dot" aria-hidden="true"></span>
          <span class="visually-hidden">{FRESH_LABEL[fresh]}, letzter Push</span>
          {relativeTime(repo.pushedAt, new Date(), 'short')}
        </span>
      </div>
    </div>
  </header>

  {#if repo.description}
    <p class="card__desc">{repo.description}</p>
  {/if}

  <ul class="stats">
    {#each stats as stat (stat.path)}
      <li>
        <a
          class={['stat', { 'stat--zero': !stat.value, 'stat--hot': stat.hot && stat.value > 0 }]}
          href={`${repo.url}/${stat.path}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span class="stat__n">{stat.value}</span>
          <span class="stat__l">
            {#if stat.icon}<span aria-hidden="true">{stat.icon}</span>{/if}
            {stat.label}
          </span>
        </a>
      </li>
    {/each}
  </ul>

  {#each registries as registry (registry.key)}
    <DownloadStats
      label={registry.label}
      total={repo[registry.key].total}
      monthly={repo[registry.key].monthly}
      months={repo[registry.key].months}
      span={repo[registry.key].span}
      note={registry.key === 'packagist' ? terNote : null}
    />
  {/each}

  {#if repo.homebrew}
    <div class="dl">
      <div class="dl__head">
        <span class="dl__total">{compactNumber(repo.homebrew.total)}</span>
        <span class="dl__src">Homebrew</span>
      </div>
      <p class="dl__sub">
        {compactNumber(repo.homebrew.install)} Installs · {repo.homebrew.releases} Releases
      </p>
    </div>
  {/if}
</article>
