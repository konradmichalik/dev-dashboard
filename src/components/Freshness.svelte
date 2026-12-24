<script>
  import { relativeTime, freshness } from '../lib/format.js';

  let { pushedAt } = $props();

  const LABEL = {
    hot: 'heute aktiv',
    fresh: 'diese Woche aktiv',
    recent: 'diesen Monat aktiv',
    stale: 'länger inaktiv',
  };

  const level = $derived(freshness(pushedAt));
</script>

<span class="fresh fresh--{level}" title="Letzter Push {relativeTime(pushedAt)}">
  <span class="fresh__dot" aria-hidden="true"></span>
  <span class="visually-hidden">{LABEL[level]}, letzter Push</span>
  {relativeTime(pushedAt, new Date(), 'short')}
</span>
