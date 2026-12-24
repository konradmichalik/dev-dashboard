<script>
  import CountUp from './CountUp.svelte';

  let { summary } = $props();

  const tiles = $derived([
    { key: 'downloads', label: 'Downloads', value: summary.downloads, accent: true },
    { key: 'monthly', label: 'pro Monat', value: summary.monthly },
    { key: 'issues', label: 'Offene Issues', value: summary.issues },
    { key: 'prs', label: 'Offene PRs', value: summary.prs },
    { key: 'stars', label: 'Stars', value: summary.stars },
    { key: 'repos', label: 'Repos', value: summary.repos },
  ]);
</script>

<dl class="kpis">
  {#each tiles as tile, i (tile.key)}
    <div class={['kpi', { 'kpi--accent': tile.accent }]} style="--i: {i}">
      <dt class="kpi__label">{tile.label}</dt>
      <dd class="kpi__value"><CountUp value={tile.value} delay={i * 60} /></dd>
    </div>
  {/each}
</dl>
