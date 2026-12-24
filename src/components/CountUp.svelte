<script>
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { compactNumber, formatNumber } from '../lib/format.js';

  let { value, delay = 0 } = $props();

  const tween = new Tween(0, { easing: cubicOut });

  $effect(() => {
    tween.set(value, { duration: prefersReducedMotion.current ? 0 : 1200, delay });
  });
</script>

<span aria-hidden="true">{compactNumber(Math.round(tween.current))}</span>
<span class="visually-hidden">{formatNumber(value)}</span>
