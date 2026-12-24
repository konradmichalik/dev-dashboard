<script>
  import IconArrowRight from '@tabler/icons-svelte/icons/arrow-right';
  import { needsAttention } from '../lib/data.js';

  let { repos } = $props();

  const headingId = $props.id();
  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  const items = $derived(
    needsAttention(repos).map((repo) =>
      repo.openPrs > 0
        ? { repo, path: 'pulls', what: plural(repo.openPrs, 'offener PR', 'offene PRs') }
        : { repo, path: 'issues', what: plural(repo.openIssues, 'Issue', 'Issues') },
    ),
  );
</script>

{#if items.length}
  <section class="attention" aria-labelledby={headingId}>
    <h2 class="eyebrow" id={headingId}>Braucht dich</h2>
    <ul class="attention__list">
      {#each items as { repo, path, what } (repo.url)}
        <li>
          <a
            class="attention__item"
            href="{repo.url}/{path}"
            target="_blank"
            rel="noopener noreferrer"
          >
            <strong>{repo.name}</strong>
            <span>{what}</span>
            <IconArrowRight size={16} aria-hidden="true" />
          </a>
        </li>
      {/each}
    </ul>
  </section>
{/if}
