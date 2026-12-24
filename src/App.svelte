<script>
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import { cubicOut } from 'svelte/easing';
  import { prefersReducedMotion } from 'svelte/motion';
  import IconChartBar from '@tabler/icons-svelte/icons/chart-bar';
  import IconLayoutGrid from '@tabler/icons-svelte/icons/layout-grid';
  import IconList from '@tabler/icons-svelte/icons/list';
  import IconSearch from '@tabler/icons-svelte/icons/search';
  import {
    loadData,
    isStale,
    filterGroup,
    filterRepos,
    groupCounts,
    repoId,
    sortRepos,
    summarize,
    SORT_OPTIONS,
  } from './lib/data.js';
  import { relativeTime } from './lib/format.js';
  import { readPref, writePref } from './lib/prefs.js';
  import Attention from './components/Attention.svelte';
  import RepoCard from './components/RepoCard.svelte';
  import RepoList from './components/RepoList.svelte';
  import SummaryStats from './components/SummaryStats.svelte';
  import ThemeToggle from './components/ThemeToggle.svelte';

  const VIEWS = [
    { key: 'grid', label: 'Kacheln', Icon: IconLayoutGrid },
    { key: 'list', label: 'Liste', Icon: IconList },
  ];
  const REFRESH_AFTER_MS = 60 * 60 * 1000; // the data is rebuilt hourly

  let status = $state('loading');
  let data = $state(null);
  let error = $state('');
  let query = $state('');
  let group = $state(null);
  let sortBy = $state('downloads');
  let view = $state(
    readPref(
      'view',
      VIEWS.map((v) => v.key),
      'grid',
    ),
  );
  let searchInput = $state(null);

  const all = $derived(data?.repos ?? []);
  const groups = $derived(groupCounts(all));
  const visible = $derived(sortRepos(filterRepos(filterGroup(all, group), query), sortBy));
  const summary = $derived(summarize(all));

  const setView = (next) => {
    view = next;
    writePref('view', next);
  };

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
      <span class="brand__mark" aria-hidden="true"><IconChartBar size={24} /></span>
      <div>
        <h1>Dev Dashboard</h1>
        {#if data}
          <p class="updated">{all.length} Repos · Daten {relativeTime(data.generatedAt)}</p>
        {/if}
      </div>
    </div>
    <div class="masthead__tools">
      <div class="search">
        <label class="visually-hidden" for="repo-search">Repositories durchsuchen</label>
        <IconSearch class="search__icon" size={18} aria-hidden="true" />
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
      <ThemeToggle />
    </div>
  </header>

  {#if status === 'loading'}
    <div class="skeleton" role="status" aria-busy="true">
      <span class="visually-hidden">Lade Daten …</span>
      {#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
        <div class="skeleton__card"></div>
      {/each}
    </div>
  {:else if status === 'error'}
    <p class="status status--error" role="alert">Fehler: {error}</p>
  {:else if all.length === 0}
    <p class="status">Keine Repositories konfiguriert.</p>
  {:else}
    <SummaryStats repos={all} {summary} />
    <Attention repos={all} />

    <nav class="toolbar" aria-label="Filter und Ansicht">
      <div class="chips">
        <button
          type="button"
          class="chip"
          aria-pressed={group === null}
          onclick={() => (group = null)}
        >
          Alle <span>{all.length}</span>
        </button>
        {#each groups as { name, count } (name)}
          <button
            type="button"
            class="chip"
            aria-pressed={group === name}
            onclick={() => (group = name)}
          >
            {name} <span>{count}</span>
          </button>
        {/each}
      </div>
      <div class="toolbar__right">
        <label class="sort">
          Sortieren
          <select bind:value={sortBy}>
            {#each SORT_OPTIONS as option (option.key)}
              <option value={option.key}>{option.label}</option>
            {/each}
          </select>
        </label>
        <div class="segmented" role="group" aria-label="Ansicht">
          {#each VIEWS as { key, label, Icon } (key)}
            <button type="button" aria-pressed={view === key} onclick={() => setView(key)}>
              <Icon size={16} aria-hidden="true" />
              {label}
            </button>
          {/each}
        </div>
      </div>
    </nav>

    {#if visible.length === 0}
      <p class="status">Keine Treffer{query ? ` für „${query}“` : ''}.</p>
    {:else if view === 'list'}
      <RepoList repos={visible} />
    {:else}
      <div class="grid">
        {#each visible as repo, i (repoId(repo))}
          <div
            class="grid__cell"
            style="--i: {Math.min(i, 12)}"
            animate:flip={{ duration: prefersReducedMotion.current ? 0 : 450, easing: cubicOut }}
          >
            <RepoCard {repo} />
          </div>
        {/each}
      </div>
    {/if}
  {/if}
</main>
