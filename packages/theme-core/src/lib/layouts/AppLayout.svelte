<!-- This request's language: the server hook copies it into <html lang> (uppercase "i" → "İ" in Turkish etc.). -->
<svelte:head>
  {#if pageLang}<meta name="pano-lang" content={pageLang} />{/if}
</svelte:head>

<PageHead
  meta={$page.data?.meta}
  siteInfo={$session.siteInfo}
  url={$page.url}
  title={resolvePageTitle($pageTitle, $_).title} />

<svelte:component this={layoutView} data={viewData} {session} {pageTitle} {getTitle}>
  <slot />
</svelte:component>

<script context="module">
  import { processLoad, processServerLoad } from "$pano/lib/ui-logics/layout-logics/AppLayoutLogics";
  import { loadView } from "$pano/registry/index.js";

  /**
   * @type {import("@sveltejs/kit").LayoutServerLoad}
   */
  export async function loadServer(event) {
    return await processServerLoad(event);
  }

  /**
   * @type {import("@sveltejs/kit").LayoutLoad}
   */
  export async function load(event) {
    // Resolved in load (not {#await} in markup): universal load data is not
    // serialized, so the component class can travel in it, and SSR renders the
    // view instead of an await-pending branch.
    const data = await processLoad(event);

    const { View, ...blocks } = await loadView(
      event,
      "AppLayoutView",
      () => import("../views/AppLayoutView.svelte"),
    );

    return { ...data, ...blocks, appLayoutView: View };
  }
</script>

<script>
  import { page } from "@panomc/sdk/core/js/appStores.js";
  import { _ } from "svelte-i18n";
  import { init } from "$pano/lib/ui-logics/layout-logics/AppLayoutLogics";
  import { onMount } from "svelte";
  import { get } from "svelte/store";
  import { avatarVersion } from "$pano/lib/Store.js";
  import PageHead from "$pano/lib/components/PageHead.svelte";
  import { resolvePageTitle } from "$pano/lib/pageTitle.util.js";
  import { currentLanguage } from "$pano/lib/language.util.js";
  import { browser } from "$app/env";

  export let data = undefined;

  const { session, pageTitle } = init(data);

  function getTitle(pt, siteName) {
    if (!pt) return siteName;
    // `raw` titles are used verbatim; `hidden` only affects the visible <PageTitle>.
    const { title: titleStr } = resolvePageTitle(pt, $_);
    return `${titleStr} \u2014 ${siteName}`;
  }

  // Layout view resolution: every layout uses a UNIQUE data key (appLayoutView)
  // because SvelteKit merges all layout+page load results into one bag —
  // a generic `View` key gets clobbered by deeper layouts/pages.
  // The page language: this request's resolved language on the server (per request, not the shared store), the
  // visitor's current choice in the browser, where it also follows a language switch without a reload.
  $: pageLang = ((browser && $currentLanguage?.code) || (data ?? $page.data)?.language?.code || "").trim();
  $: if (browser && pageLang && document.documentElement.lang !== pageLang) document.documentElement.lang = pageLang;

  $: viewData = data ?? $page.data;
  $: layoutView = viewData?.appLayoutView ?? $page.data.appLayoutView;
</script>
