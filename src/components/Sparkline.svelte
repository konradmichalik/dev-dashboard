<script>
  import { formatNumber, monthLabel } from '../lib/format.js';

  let { labels = [], values = [], variant = 'card', height = 36 } = $props();

  const W = 240;
  const H = 44;
  const GAP = $derived(variant === 'row' ? 3 : 4);
  // The newest bucket is the running month, the one before it the last complete one.
  const lastFull = $derived(values.length - 2);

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
  <div class="spark-wrap spark-wrap--{variant}">
    <svg
      class="spark"
      style:height="{height}px"
      viewBox="0 0 {W} {H}"
      role="img"
      aria-label={summary}
      preserveAspectRatio="none"
      onpointermove={onMove}
      onpointerleave={() => (hovered = null)}
    >
      {#each values as value, i (i)}
        <rect
          class={[
            'bar',
            {
              'bar--active': hovered === i,
              'bar--full': i === lastFull,
              'bar--running': i === values.length - 1,
            },
          ]}
          style:--b={i}
          x={i * (barWidth + GAP)}
          y={H - (value / max) * H}
          width={barWidth}
          height={Math.max(1, (value / max) * H)}
          rx="1.5"
        />
      {/each}
    </svg>
    {#if variant === 'hero'}
      <div class="spark-axis" aria-hidden="true">
        <span>{monthLabel(labels[0], 'short')}</span>
        <span>{monthLabel(labels.at(-1), 'short')} · läuft</span>
      </div>
    {/if}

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
