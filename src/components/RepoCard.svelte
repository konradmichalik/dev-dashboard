<script>
  import IconCircleDot from '@tabler/icons-svelte/icons/circle-dot';
  import IconGitPullRequest from '@tabler/icons-svelte/icons/git-pull-request';
  import IconStar from '@tabler/icons-svelte/icons/star';
  import {
    additionalDownloads,
    downloadSeries,
    downloadSources,
    totalDownloads,
  } from '../lib/data.js';
  import { compactNumber, relativeTime, versionLabel } from '../lib/format.js';
  import { computeTrend } from '../lib/trend.js';
  import Freshness from './Freshness.svelte';
  import RepoLogo from './RepoLogo.svelte';
  import Sparkline from './Sparkline.svelte';
  import TrendBadge from './TrendBadge.svelte';

  let { repo } = $props();

  const version = $derived(versionLabel(repo.release?.tag));
  const counts = $derived([
    { path: 'issues', label: 'Issues', value: repo.openIssues, Icon: IconCircleDot },
    {
      path: 'pulls',
      label: 'Pull Requests',
      value: repo.openPrs,
      Icon: IconGitPullRequest,
      alert: true,
    },
    { path: 'stargazers', label: 'Stars', value: repo.stars, Icon: IconStar },
  ]);
  const sources = $derived(downloadSources(repo));
  const extras = $derived(additionalDownloads(repo));
  const series = $derived(downloadSeries(repo));
  // Trend over complete months only — the running month would always look like a dip.
  const trend = $derived(computeTrend(series.values.slice(0, -1)));
</script>

<article class="card">
  <header class="card__head">
    <RepoLogo {repo} />
    <div class="card__title">
      <h3><a href={repo.url} target="_blank" rel="noopener noreferrer">{repo.name}</a></h3>
      <p class="card__meta">
        <span>{repo.group}</span>
        {#if repo.language}<span>{repo.language}</span>{/if}
        {#if version}
          <a
            href={repo.release.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Neueste Version, veröffentlicht {relativeTime(repo.release.publishedAt)}"
          >
            {version}
          </a>
        {/if}
      </p>
    </div>
  </header>

  <p class="card__desc">{repo.description}</p>

  <div class="card__counts">
    {#each counts as { path, label, value, Icon, alert } (path)}
      <a
        class={['count', { 'count--zero': !value, 'count--alert': alert && value > 0 }]}
        href="{repo.url}/{path}"
        target="_blank"
        rel="noopener noreferrer"
      >
        <Icon size={16} aria-hidden="true" />
        <strong>{value}</strong>
        <span class="visually-hidden">{label}</span>
      </a>
    {/each}
    <Freshness pushedAt={repo.pushedAt} />
  </div>

  {#if sources.length}
    <footer class="card__downloads">
      <div>
        <span class="card__total">{compactNumber(totalDownloads(repo))}</span>
        <p class="card__source">
          <span>{sources.join(' · ')}</span>
          <TrendBadge {trend} />
        </p>
        {#each extras as extra (extra.label)}
          <p class="card__extra" title="Überschneidet sich mit Packagist, daher nicht eingerechnet">
            zusätzlich {compactNumber(extra.value)} über {extra.label}
          </p>
        {/each}
      </div>
      {#if series.values.length}
        <div class="card__chart"><Sparkline labels={series.labels} values={series.values} /></div>
      {/if}
    </footer>
  {/if}
</article>
