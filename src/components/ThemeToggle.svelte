<script>
  import IconMoon from '@tabler/icons-svelte/icons/moon';
  import IconSun from '@tabler/icons-svelte/icons/sun';
  import { currentTheme, applyTheme, followSystemTheme } from '../lib/theme.js';

  let theme = $state(currentTheme());

  $effect(() => followSystemTheme((next) => (theme = next)));

  const toggle = () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(theme);
  };
</script>

<button
  type="button"
  class="theme-toggle"
  onclick={toggle}
  aria-label={theme === 'dark' ? 'Hellmodus aktivieren' : 'Dunkelmodus aktivieren'}
  title={theme === 'dark' ? 'Hellmodus' : 'Dunkelmodus'}
>
  {#if theme === 'dark'}
    <IconSun size={20} aria-hidden="true" />
  {:else}
    <IconMoon size={20} aria-hidden="true" />
  {/if}
</button>
