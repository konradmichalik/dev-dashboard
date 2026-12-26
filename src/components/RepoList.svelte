<script>
  import { additionalDownloads, downloadSeries, repoId, totalDownloads } from '../lib/data.js';
  import { compactNumber, versionLabel } from '../lib/format.js';
  import { computeTrend } from '../lib/trend.js';
  import Freshness from './Freshness.svelte';
  import RepoLogo from './RepoLogo.svelte';
  import Sparkline from './Sparkline.svelte';
  import TrendBadge from './TrendBadge.svelte';

  let { repos } = $props();

  const rows = $derived(
    repos.map((repo) => {
      const series = downloadSeries(repo);
      return { repo, series, trend: computeTrend(series.values.slice(0, -1)) };
    }),
  );
</script>

<div class="list">
  <table>
    <thead>
      <tr>
        <th scope="col">Repository</th>
        <th scope="col" class="list__wide">Letzter Push</th>
        <th scope="col" class="list__num">Issues</th>
        <th scope="col" class="list__num">PRs</th>
        <th scope="col" class="list__num list__wide">Stars</th>
        <th scope="col" class="list__num">Downloads</th>
        <th scope="col" class="list__wide">12 Monate</th>
        <th scope="col" class="list__num list__wide">Trend</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as { repo, series, trend } (repoId(repo))}
        <tr>
          <th scope="row">
            <div class="list__repo">
              <RepoLogo {repo} size={28} />
              <div>
                <a href={repo.url} target="_blank" rel="noopener noreferrer">{repo.name}</a>
                <span>
                  {repo.group}{repo.release?.tag ? ` · ${versionLabel(repo.release.tag)}` : ''}
                </span>
              </div>
            </div>
          </th>
          <td class="list__wide"><Freshness pushedAt={repo.pushedAt} /></td>
          <td class="list__num">
            <a href="{repo.url}/issues" target="_blank" rel="noopener noreferrer">
              {repo.openIssues}
            </a>
          </td>
          <td class={['list__num', { list__alert: repo.openPrs > 0 }]}>
            <a href="{repo.url}/pulls" target="_blank" rel="noopener noreferrer">{repo.openPrs}</a>
          </td>
          <td class="list__num list__wide">{repo.stars}</td>
          <td class="list__num list__strong">
            {compactNumber(totalDownloads(repo))}
            {#each additionalDownloads(repo) as extra (extra.label)}
              <span
                class="list__extra"
                title="Überschneidet sich mit Packagist, daher nicht eingerechnet"
              >
                +{compactNumber(extra.value)}
                {extra.label}
              </span>
            {/each}
          </td>
          <td class="list__wide">
            <Sparkline labels={series.labels} values={series.values} variant="row" height={24} />
          </td>
          <td class="list__num list__wide"><TrendBadge {trend} /></td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
