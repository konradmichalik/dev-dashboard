<script>
  import { formatNumber, monthLabel } from '../lib/format.js';

  let { labels = [], values = [] } = $props();

  const W = 240;
  const H = 44;
  const GAP = 4;
  const patternId = $props.id();

  let hovered = $state(null);

  const max = $derived(Math.max(1, ...values));
  const barWidth = $derived(values.length ? (W - GAP * (values.length - 1)) / values.length : 0);
  const total = $derived(values.reduce((sum, v) => sum + v, 0));
  const summary = $derived(
    `Monatliche Downloads der letzten ${values.length} Monate, insgesamt ${formatNumber(total)}. Der letzte Monat läuft noch.`,
  );

  const colCenter = (i) => ((i * (barWidth + GAP) + barWidth / 2) / W) * 100;
  // Anchor the tooltip off-center near the edges so it never leaves the card.
  const tipShift = (i) => (i < 2 ? 15 : i > values.length - 3 ? 85 : 50);

  const onMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const frac = (event.clientX - box.left) / box.width;
    hovered = Math.min(values.length - 1, Math.max(0, Math.floor(frac * values.length)));
  };
</script>

{#if values.length}
  <div class="spark-wrap">
    <svg
      class="spark"
      viewBox="0 0 {W} {H}"
      role="img"
      aria-label={summary}
      preserveAspectRatio="none"
      style:--hatch="url(#{patternId})"
      onpointermove={onMove}
      onpointerleave={() => (hovered = null)}
    >
      <defs>
        <pattern
          id={patternId}
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="2" height="5" fill="currentColor" />
        </pattern>
      </defs>
      {#each values as value, i (i)}
        <rect
          class={['bar', { 'bar--active': hovered === i, 'bar--running': i === values.length - 1 }]}
          style:--b={i}
          x={i * (barWidth + GAP)}
          y={H - (value / max) * H}
          width={barWidth}
          height={Math.max(1, (value / max) * H)}
          rx="1.5"
        />
      {/each}
    </svg>
    <div class="spark-axis" aria-hidden="true">
      <span>{monthLabel(labels[0], 'short')}</span>
      <span>{monthLabel(labels.at(-1), 'short')}</span>
    </div>

    {#if hovered !== null}
      <div class="spark-tip" style="left: {colCenter(hovered)}%; --shift: {tipShift(hovered)}%">
        <strong>{formatNumber(values[hovered])}</strong> Downloads
        <span class="spark-tip__month">
          {monthLabel(labels[hovered])}{hovered === values.length - 1 ? ' (laufend)' : ''}
        </span>
      </div>
    {/if}
  </div>
{/if}
