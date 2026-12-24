<script>
  import IconTrendingUp from '@tabler/icons-svelte/icons/trending-up';
  import IconTrendingDown from '@tabler/icons-svelte/icons/trending-down';
  import IconMinus from '@tabler/icons-svelte/icons/minus';
  import { formatPercent } from '../lib/format.js';

  let { trend } = $props();

  const ICON = { up: IconTrendingUp, down: IconTrendingDown, flat: IconMinus };
  const LABEL = { up: 'steigend', down: 'fallend', flat: 'stabil' };

  const Icon = $derived(trend ? ICON[trend.direction] : null);
</script>

{#if trend}
  <span class="trend trend--{trend.direction}" title="Letzter abgeschlossener Monat ggü. Vormonat">
    <Icon size={14} aria-hidden="true" />
    <span>{trend.percent == null ? '–' : formatPercent(trend.percent)}</span>
    <span class="visually-hidden">Download-Trend gegenüber Vormonat: {LABEL[trend.direction]}</span>
  </span>
{/if}
