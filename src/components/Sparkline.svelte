<script>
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
    `Monatliche Downloads der letzten ${values.length} Monate, insgesamt ${total}. Der letzte Monat läuft noch.`,
  );

  const monthName = (label, month = 'short', year = 'numeric') => {
    if (!label) return '';
    const [y, m] = label.split('-');
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, 1));
    return new Intl.DateTimeFormat('de', { month, year }).format(date);
  };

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
        {@const running = i === values.length - 1}
        <rect
          class="bar"
          class:bar--active={hovered === i}
          class:bar--running={running}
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
      <span>{monthName(labels[0], 'short', '2-digit')}</span>
      <span>{monthName(labels[labels.length - 1], 'short', '2-digit')}</span>
    </div>

    {#if hovered !== null}
      <div class="spark-tip" style="left: {colCenter(hovered)}%; --shift: {tipShift(hovered)}%">
        <strong>{values[hovered].toLocaleString('de-DE')}</strong> Downloads
        <span class="spark-tip__month">
          {monthName(labels[hovered], 'long')}{hovered === values.length - 1 ? ' (laufend)' : ''}
        </span>
      </div>
    {/if}
  </div>
{/if}
