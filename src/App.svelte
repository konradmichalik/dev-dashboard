<script>
  import { onMount } from 'svelte';
  import {
    loadData,
    isStale,
    groupRepos,
    filterRepos,
    sortRepos,
    summarize,
    SORT_OPTIONS,
  } from './lib/data.js';
  import { relativeTime } from './lib/format.js';
  import RepoGroup from './components/RepoGroup.svelte';
  import SummaryStats from './components/SummaryStats.svelte';
  import ThemeToggle from './components/ThemeToggle.svelte';

  let status = $state('loading');
  let data = $state(null);
  let error = $state('');
  let query = $state('');
  let sortBy = $state('downloads');
  let searchInput = $state(null);

  const filtered = $derived(data ? filterRepos(data.repos, query) : []);
  const summary = $derived(summarize(filtered));
  const groups = $derived(
    groupRepos(filtered).map((g) => ({ ...g, repos: sortRepos(g.repos, sortBy) })),
  );

  // "/" jumps into the search from anywhere, Escape clears it.
  const onKeydown = (event) => {
    const typing = event.target.closest?.('input, select, textarea');
    if (event.key === '/' && !typing && searchInput) {
      event.preventDefault();
      searchInput.focus();
    } else if (event.key === 'Escape' && event.target === searchInput) {
      query = '';
    }
  };

  const REFRESH_AFTER_MS = 60 * 60 * 1000; // the data is rebuilt hourly

  const refresh = async () => {
    try {
      data = await loadData(import.meta.env.BASE_URL);
      status = 'ready';
    } catch (e) {
      if (data) return; // a failed background refresh keeps what is on screen
      error = e.message;
      status = 'error';
    }
  };

  // A dashboard tab tends to stay open: reload once it is looked at again.
  const onVisibilityChange = () => {
    if (
      document.visibilityState === 'visible' &&
      data &&
      isStale(data.generatedAt, REFRESH_AFTER_MS)
    ) {
      refresh();
    }
  };

  onMount(refresh);
</script>

<svelte:window onkeydown={onKeydown} />
<svelte:document onvisibilitychange={onVisibilityChange} />

<main>
  <header class="masthead">
    <div class="brand">
      <span class="brand__mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22">
          <rect x="3" y="13" width="4" height="8" rx="1" />
          <rect x="10" y="8" width="4" height="13" rx="1" />
          <rect x="17" y="3" width="4" height="18" rx="1" />
        </svg>
      </span>
      <div>
        <h1>Dev Dashboard</h1>
        {#if data}
          <p class="updated">
            <span class="updated__dot" aria-hidden="true"></span>
            Daten {relativeTime(data.generatedAt)}
          </p>
        {/if}
      </div>
    </div>
    <ThemeToggle />
  </header>

  {#if status === 'ready' && data.repos.length}
    <SummaryStats {summary} />

    <div class="toolbar">
      <div class="search">
        <label class="visually-hidden" for="repo-search">Repositories durchsuchen</label>
        <svg class="search__icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <line x1="16.5" y1="16.5" x2="21" y2="21" />
        </svg>
        <input
          id="repo-search"
          type="search"
          placeholder="Name, Sprache, Gruppe …"
          bind:value={query}
          bind:this={searchInput}
          autocomplete="off"
        />
        <kbd class="search__kbd" aria-hidden="true">/</kbd>
      </div>
      <fieldset class="segmented">
        <legend class="visually-hidden">Sortieren nach</legend>
        {#each SORT_OPTIONS as option (option.key)}
          <label class="segmented__opt">
            <input type="radio" name="sort" value={option.key} bind:group={sortBy} />
            <span>{option.label}</span>
          </label>
        {/each}
      </fieldset>
    </div>
  {/if}

  {#if status === 'loading'}
    <div class="skeleton" role="status" aria-busy="true">
      <span class="visually-hidden">Lade Daten …</span>
      {#each [0, 1, 2, 3, 4, 5] as i (i)}
        <div class="skeleton__card"></div>
      {/each}
    </div>
  {:else if status === 'error'}
    <p class="status status--error" role="alert">Fehler: {error}</p>
  {:else if data.repos.length === 0}
    <p class="status">Keine Repositories konfiguriert.</p>
  {:else if groups.length === 0}
    <p class="status">Keine Treffer für „{query}“.</p>
  {:else}
    {#each groups as group (group.name)}
      <RepoGroup name={group.name} repos={group.repos} />
    {/each}
  {/if}
</main>
