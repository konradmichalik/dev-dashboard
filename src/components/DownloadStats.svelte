<script>
  import { compactNumber } from '../lib/format.js';
  import { computeTrend } from '../lib/trend.js';
  import Sparkline from './Sparkline.svelte';
  import TrendBadge from './TrendBadge.svelte';

  let { label, total, monthly, months, span = null, note = null } = $props();

  // The last bucket is the current, still-running month — comparing it to a full
  // previous month always skews negative. Drop it so the trend reflects the two
  // most recent *completed* months. The graph still shows the running month.
  const trend = $derived(computeTrend((months?.values ?? []).slice(0, -1)));
</script>

<div class="dl">
  <div class="dl__head">
    <span class="dl__total">{compactNumber(total)}</span>
    <span class="dl__src">{label}{span ? ` · ${span}` : ''}</span>
    <TrendBadge {trend} />
  </div>
  <p class="dl__sub">
    <span><strong>{compactNumber(monthly)}</strong> / Monat</span>
    {#if note}<span>{note}</span>{/if}
  </p>
  {#if months?.values?.length}
    <Sparkline labels={months.labels} values={months.values} />
  {/if}
</div>
