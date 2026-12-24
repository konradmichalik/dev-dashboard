<script>
  import { flip } from 'svelte/animate';
  import { cubicOut } from 'svelte/easing';
  import { prefersReducedMotion } from 'svelte/motion';
  import { repoId, summarize } from '../lib/data.js';
  import { compactNumber } from '../lib/format.js';
  import RepoCard from './RepoCard.svelte';

  let { name, repos } = $props();

  const totals = $derived(summarize(repos));
  const headingId = $props.id();
</script>

<section class="group" aria-labelledby={headingId}>
  <header class="group__head">
    <h2 class="group__title" id={headingId}>
      {name}
      <span class="group__count">{repos.length}</span>
    </h2>
    <p class="group__meta">
      <span><strong>{compactNumber(totals.downloads)}</strong> Downloads</span>
      <span><strong>{totals.issues}</strong> Issues</span>
      <span><strong>{totals.prs}</strong> PRs</span>
    </p>
  </header>
  <div class="group__grid">
    {#each repos as repo, i (repoId(repo))}
      <div
        class="group__cell"
        style="--i: {Math.min(i, 12)}"
        animate:flip={{ duration: prefersReducedMotion.current ? 0 : 450, easing: cubicOut }}
      >
        <RepoCard {repo} />
      </div>
    {/each}
  </div>
</section>
