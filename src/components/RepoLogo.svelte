<script>
  let { repo, size = 36 } = $props();

  const base = import.meta.env.BASE_URL;
</script>

{#if repo.logo}
  <img
    class="logo"
    src={base + repo.logo}
    alt=""
    loading="lazy"
    decoding="async"
    width={size}
    height={size}
  />
{:else}
  <span
    class="logo logo--placeholder"
    style:width="{size}px"
    style:height="{size}px"
    aria-hidden="true"
  >
    {repo.name.charAt(0).toUpperCase()}
  </span>
{/if}
