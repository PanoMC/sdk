<script>
  import { onMount, setContext } from "svelte";
  import { page } from "@panomc/sdk/core/js/appStores.js";
  import { browser } from "$app/env";
  import { markAvatarVersionHydrated } from "$pano/lib/avatarVersion.js";
  import { markAppBooted } from "$pano/kit/hooks-client.js";
  import AppLayout from "$pano/lib/layouts/AppLayout.svelte";
  import FallbackLinks from "$pano/lib/components/FallbackLinks.svelte";
  import MainLayout from "$pano/lib/layouts/MainLayout.svelte";
  import { getThemeProvides } from "$pano/registry/index.js";
  import { installModalStacking } from "$pano/lib/modalStacking.js";
  import { installLogoTrim } from "$pano/lib/logoTrim.js";
  import {
    createFallbackStyles,
    setActiveFallbackStyles,
    STYLES_CONTEXT,
  } from "$pano/lib/fallbackStyles.js";

  export let data;

  // The stylesheets of the plugin views this render uses (doc 03 section 4.4): views add keys while they render,
  // the links below are rendered after the page, so the server has collected every key by then.
  const styles = createFallbackStyles({ browser });

  setContext(STYLES_CONTEXT, styles);
  setActiveFallbackStyles(styles);

  $: provides = getThemeProvides();
  $: plugins = data.pluginStyles ?? {};

  $: isThemeSettings = $page.route.id?.includes("(theme-settings)");
  $: isResetLayout = $page.data.resetLayout;
  $: showMainLayout = !isThemeSettings && !isResetLayout;

  onMount(() => {
    markAvatarVersionHydrated();
    // Arms the hydration watchdog's "booted" state only after the page really rendered. An
    // error render (a route chunk that failed to load) keeps it unarmed so the watchdog can
    // still issue its one recovery reload.
    if (!$page.error) {
      markAppBooted();
    }
    // Modals of plugin views stay above their backdrop even inside a theme's stacking contexts.
    const stopModalStacking = installModalStacking(document);
    // Logos a theme marks with data-logo-trim lose their transparent margin.
    const stopLogoTrim = installLogoTrim(document);
    return () => {
      stopModalStacking?.();
      stopLogoTrim?.();
    };
  });
</script>

<AppLayout {data}>
  {#if showMainLayout}
    <MainLayout>
      <slot />
    </MainLayout>
  {:else}
    <slot />
  {/if}
</AppLayout>

<!-- after the page: a child component runs where it is placed, so the server has collected every key (FallbackLinks) -->
<FallbackLinks {styles} {plugins} {provides} />
