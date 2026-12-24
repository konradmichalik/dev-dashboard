<script>
  import { activeCount, downloadSeries, mergeSeries } from '../lib/data.js';
  import { compactNumber } from '../lib/format.js';
  import { computeTrend } from '../lib/trend.js';
  import CountUp from './CountUp.svelte';
  import Sparkline from './Sparkline.svelte';
  import TrendBadge from './TrendBadge.svelte';

  let { repos, summary } = $props();

  const series = $derived(mergeSeries(repos.map(downloadSeries)));
  // The running month is incomplete: compare the two complete months before it.
  const complete = $derived(series.values.slice(0, -1));
  const trend = $derived(computeTrend(complete));
  const repoHint = (count) => `in ${count} ${count === 1 ? 'Repo' : 'Repos'}`;
  const tiles = $derived([
    { key: 'prs', label: 'Offene PRs', value: summary.prs, hint: repoHint(summary.reposWithPrs) },
    {
      key: 'issues',
      label: 'Offene Issues',
      value: summary.issues,
      hint: repoHint(summary.reposWithIssues),
    },
    { key: 'stars', label: 'Stars', value: summary.stars, hint: 'über alle Repos' },
    {
      key: 'active',
      label: 'Aktiv diese Woche',
      value: activeCount(repos),
      hint: `von ${summary.repos} Repos`,
    },
  ]);
</script>

<section class="overview" aria-label="Kennzahlen">
  <div class="hero">
    <div class="hero__figures">
      <span class="eyebrow">Downloads gesamt</span>
      <span class="hero__value"><CountUp value={summary.downloads} /></span>
      {#if complete.length}
        <p class="hero__sub">
          <strong>{compactNumber(complete.at(-1))}</strong> im letzten Monat
          <TrendBadge {trend} />
        </p>
      {/if}
    </div>
    {#if series.values.length}
      <div class="hero__chart">
        <Sparkline labels={series.labels} values={series.values} variant="hero" height={96} />
      </div>
    {/if}
  </div>

  <dl class="tiles">
    {#each tiles as tile, i (tile.key)}
      <div
        class={['tile', { 'tile--alert': tile.key === 'prs' && tile.value > 0 }]}
        style="--i: {i}"
      >
        <dt class="tile__label">{tile.label}</dt>
        <dd class="tile__value"><CountUp value={tile.value} delay={i * 60} /></dd>
        <dd class="tile__hint">{tile.hint}</dd>
      </div>
    {/each}
  </dl>
</section>
