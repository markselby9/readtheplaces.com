<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import maplibregl from 'maplibre-gl';
  import 'maplibre-gl/dist/maplibre-gl.css';
  import type { Book, BuiltWaypoint } from '@rtp/schema';
  import { historicalStyle, modernStyle } from '../lib/mapstyle';
  import { googleMaps, streetView } from '../lib/links';
  import { groupIndexOf } from '../lib/stops';

  interface Props {
    book: Book;
    groups: BuiltWaypoint[][];
  }
  const { book, groups }: Props = $props();

  // ?stop=<waypoint-id> lands the reader on that place (the atlas, the book
  // page and shared links all point here). Read once at startup; the cursor
  // effect below keeps the URL in step as the reader moves.
  const initialStop =
    typeof location !== 'undefined'
      ? groupIndexOf(groups, new URLSearchParams(location.search).get('stop'))
      : -1;
  let cursor = $state(initialStop >= 0 ? initialStop : 0);
  let wipe = $state(52);
  let ready = $state(false);
  let mapFailed = $state(false);

  // A reader who asks for less motion should not get 1.5s camera flights. CSS
  // handles the pins; the map camera is JavaScript, so it has to be checked here.
  const reduceMotion =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const group = $derived(groups[cursor]!);
  const paired = $derived(
    group.length > 1 && group.some((w) => (w.simultaneousWith ?? []).length > 0),
  );

  const historical = book.layers?.historical ?? null;
  const cited = book.sourcing === 'cited';

  let now: maplibregl.Map | undefined;
  let then: maplibregl.Map | undefined;
  let resize: ResizeObserver | undefined;
  const pins = new Map<string, HTMLElement[]>();

  function frame(g: BuiltWaypoint[]) {
    if (!ready || !now) return;
    if (g.length > 1) {
      // Frame both at once. The distance between them is the point.
      const bounds = g.reduce(
        (acc, w) => acc.extend(w.coords),
        new maplibregl.LngLatBounds(g[0]!.coords, g[0]!.coords),
      );
      now.fitBounds(bounds, {
        padding: Math.min(110, now.getContainer().clientWidth / 5),
        duration: reduceMotion ? 0 : 1600,
        maxZoom: 14.4,
      });
    } else {
      now.flyTo({ center: g[0]!.coords, zoom: 15.6, duration: reduceMotion ? 0 : 1500 });
    }
  }

  onMount(() => {
    const view = { center: book.center, zoom: book.zoom, attributionControl: false as const };

    // A dead map must not look like a slow one. The text never waits for the
    // map, and if the map never arrives the stage says so and points at the
    // static plates on the book page. The watchdog starts before the map is
    // constructed, and construction itself is guarded: when WebGL context
    // creation fails, MapLibre's constructor throws ("Failed to initialize
    // WebGL") before any error handler exists, which used to leave a silent
    // blank stage — no tiles, no pins, no controls, no explanation.
    setTimeout(() => {
      if (!ready) mapFailed = true;
    }, 15000);

    try {
      now = new maplibregl.Map({ container: 'map-now', style: modernStyle(), ...view });
    } catch {
      mapFailed = true;
      return;
    }
    now.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    now.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    now.on('error', () => {
      if (!ready) mapFailed = true;
    });

    if (historical) {
      // The second WebGL context is the likelier one to fail. Losing the
      // historical layer degrades the wipe; losing the whole reader to an
      // uncaught throw would be worse, so guard it separately.
      try {
        then = new maplibregl.Map({
          container: 'map-then',
          style: historicalStyle(historical.tiles, historical.attribution),
          ...view,
          interactive: false,
        });
      } catch {
        then = undefined;
      }
      now.on('move', () =>
        then?.jumpTo({
          center: now!.getCenter(),
          zoom: now!.getZoom(),
          bearing: now!.getBearing(),
          pitch: now!.getPitch(),
        }),
      );
    }

    // A marker lives inside its own map's container, and #map-then paints above
    // #map-now. A pin added only to the modern map disappears wherever the
    // historical map covers it, so every waypoint gets one on both. The wipe
    // then reveals whichever is appropriate and the pin reads as continuous.
    for (const w of groups.flat()) {
      const maps = [now, then].filter((m): m is maplibregl.Map => m !== undefined);
      const twins = maps.map((map) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'pin';
        el.setAttribute('aria-label', `Go to ${w.name} (${w.progressLabel})`);
        el.style.setProperty('--c', book.characters[w.character]!.color);
        el.title = `${w.progressLabel} · ${w.name}`;
        el.addEventListener('click', () => {
          cursor = groups.findIndex((g) => g.some((x) => x.id === w.id));
        });
        new maplibregl.Marker({ element: el }).setLngLat(w.coords).addTo(map);
        return el;
      });
      pins.set(w.id, twins);
    }

    now.on('load', () => {
      ready = true;
      frame(group);
    });

    // MapLibre only tracks window resize, not the container's own size, so
    // observe the stage and resize both maps whenever it changes (rotation,
    // split-view, the mobile breakpoint flipping the grid).
    const stage = document.getElementById('stage')!;
    resize = new ResizeObserver(() => {
      now?.resize();
      then?.resize();
    });
    resize.observe(stage);
  });

  onDestroy(() => {
    resize?.disconnect();
    now?.remove();
    then?.remove();
  });

  // The map is an illustration of the text. The text must never wait for it, so
  // pin state and camera are a reaction to the cursor, never a gate on it.
  $effect(() => {
    const live = new Set(group.map((w) => w.id));
    const seen = new Set(
      groups
        .slice(0, cursor)
        .flat()
        .map((w) => w.id),
    );

    for (const [id, els] of pins) {
      for (const el of els) {
        el.classList.toggle('active', live.has(id));
        el.classList.toggle('paired', live.has(id) && paired);
        el.classList.toggle('visited', !live.has(id) && seen.has(id));
      }
    }
    frame(group);

    // Keep the URL shareable and Back-proof without a history entry per stop.
    if (typeof history !== 'undefined') {
      const url = new URL(location.href);
      url.searchParams.set('stop', group[0]!.id);
      history.replaceState(null, '', url);
    }
    // A new stop starts at its beginning, and its tick stays visible.
    document.querySelector('.stops')?.scrollTo({ top: 0 });
    document
      .querySelector('.tick[aria-current]')
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  });

  function startDrag(e: PointerEvent) {
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    const stage = document.getElementById('stage')!;

    const move = (ev: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      wipe = Math.min(94, Math.max(6, ((ev.clientX - r.left) / r.width) * 100));
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  }

  function onKey(e: KeyboardEvent) {
    // Arrows belong to whatever has focus first: the wipe slider, the map
    // canvas (keyboard panning), a text field, or a modified shortcut.
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest('#wipe-handle, input, select, textarea, .maplibregl-canvas')) return;
    if (e.key === 'ArrowRight') cursor = Math.min(groups.length - 1, cursor + 1);
    if (e.key === 'ArrowLeft') cursor = Math.max(0, cursor - 1);
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="reader">
  <section id="stage" style={`--wipe:${wipe}%`} aria-label="Map of the current stop">
    <div id="map-now" class="map"></div>
    {#if mapFailed && !ready}
      <div class="map-failed" role="status">
        <p>The live map could not load.</p>
        <p>
          The places still read in order here, and every stop has a static map on
          <a href={`/${book.id}/`}>the book page</a>.
        </p>
      </div>
    {/if}

    {#if historical}
      <div id="map-then" class="map"></div>
      <span class="era now">Today</span>
      <span class="era then">{historical.name}</span>
      <div
        id="wipe-handle"
        role="slider"
        tabindex="0"
        aria-label="Compare the modern map with the historical one"
        aria-valuemin="6"
        aria-valuemax="94"
        aria-valuenow={Math.round(wipe)}
        onpointerdown={startDrag}
        onkeydown={(e) => {
          if (e.key === 'ArrowLeft') wipe = Math.max(6, wipe - 4);
          if (e.key === 'ArrowRight') wipe = Math.min(94, wipe + 4);
        }}
      >
        <span class="grip">THEN ⟷ NOW</span>
      </div>
    {/if}
  </section>

  <aside class="panel">
    <header>
      <a class="back" href={`/${book.id}/`}>← Back to the book</a>
      <h1 class="title">{book.title}</h1>
      <p class="byline">{book.setting.note}</p>
    </header>

    <nav class="strip" aria-label="Progress through the novel">
      {#each groups as g, i (g[0]!.id)}
        <button
          class="tick"
          aria-current={i === cursor ? 'true' : undefined}
          aria-label={`Stop ${i + 1}: ${g.map((w) => w.name).join(' and ')} (${g[0]!.progressLabel})`}
          onclick={() => (cursor = i)}
        >
          {g[0]!.progressLabel}
          <span class="dots">
            {#each g as w (w.id)}
              <span class="dot" style={`--c:${book.characters[w.character]!.color}`}></span>
            {/each}
          </span>
        </button>
      {/each}
    </nav>

    <div class="stops">
      {#if paired}
        <p class="simul">
          The novel holds <strong>two places in one sentence</strong>, at one stroke of the clock.
          The characters never meet.
        </p>
      {/if}

      {#each group as w (w.id)}
        <article class="stop" style={`--c:${book.characters[w.character]!.color}`}>
          <span class="who">{book.characters[w.character]!.name}</span>
          <h2 class="place-name" data-certainty={w.placeCertainty}>{w.name}</h2>
          <p class="when">
            {w.progressLabel}{cited ? '' : ` · ${Math.round(w.position * 100)}% through the novel`}
            {#if w.placeCertainty !== 'explicit'}
              <span class="certainty-inline">{w.placeCertainty.replace('_', ' ')} place</span>
            {/if}
          </p>
          {#if w.passage}
            <blockquote>{w.passage}</blockquote>
          {/if}
          <p class="note">{w.note}</p>
          {#if cited && w.reference}
            <p class="reference">{w.reference}</p>
          {/if}
          <p class="certainty">
            <span class="certainty-tag">{w.placeCertainty.replace('_', ' ')}</span>
            <span
              >{w.certaintyNote ??
                (cited ? 'Named in the book.' : 'Named directly in the text.')}</span
            >
          </p>
          <p class="actions">
            <a href={googleMaps(w.coords)} target="_blank" rel="noopener">Google Maps ↗</a>
            <a href={streetView(w.coords)} target="_blank" rel="noopener">Street View ↗</a>
          </p>
        </article>
      {/each}
    </div>

    <footer class="nav">
      <button disabled={cursor === 0} onclick={() => cursor--}>← Back</button>
      <span class="pos" aria-live="polite">
        Stop {cursor + 1} of {groups.length}: {group.map((w) => w.name).join(' and ')}
      </span>
      {#if cursor === groups.length - 1}
        <a class="primary end-link" href={`/${book.id}/`}>The end — back to the book →</a>
      {:else}
        <button class="primary" onclick={() => cursor++}>Next stop →</button>
      {/if}
    </footer>
  </aside>
</div>

<style>
  .reader {
    display: grid;
    grid-template-columns: 1fr 30rem;
    height: 100dvh;
  }

  #stage {
    position: relative;
    overflow: hidden;
    background: var(--paper-3);
  }

  /* ID selectors, not the .map class: MapLibre adds .maplibregl-map to the
     container, and its stylesheet (position: relative) is bundled after this
     one, so an equal-specificity class rule loses. The container then sits
     in flow with height auto, collapses to zero around its absolutely
     positioned canvas/controls/pins, and overflow: hidden clips the lot —
     a blank paper stage with a fully working DOM (Imperium, 30 Dec 2026).
     The atlas never had this bug because #map-atlas is an ID. */
  #map-now,
  #map-then {
    position: absolute;
    inset: 0;
  }

  /* Two synced maps and a clip-path beat an opacity blend: you read this street
     then, and this street now, rather than a muddy average of the two. */
  #map-then {
    clip-path: inset(0 0 0 var(--wipe, 50%));
  }

  /* The map is an illustration. Filtered to ink on paper so the only colour in
     the frame is the historical survey and the pins. */
  :global(#map-now canvas) {
    filter: grayscale(1) sepia(0.16) brightness(1.06) contrast(0.9);
  }
  :global(#map-then canvas) {
    filter: sepia(0.26) contrast(1.05);
  }

  #wipe-handle {
    position: absolute;
    inset-block: 0;
    left: var(--wipe, 50%);
    width: 2px;
    background: var(--paper);
    box-shadow:
      0 0 0 1px rgb(0 0 0 / 0.15),
      0 0 22px rgb(0 0 0 / 0.2);
    cursor: ew-resize;
    touch-action: none;
    z-index: 5;
  }
  #wipe-handle::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    width: 46px;
    height: 46px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    background: var(--paper);
    box-shadow: 0 2px 14px rgb(0 0 0 / 0.28);
  }
  #wipe-handle .grip {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 1;
    font-family: var(--sans);
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.09em;
    color: var(--ink-2);
    white-space: nowrap;
    pointer-events: none;
  }

  .era {
    position: absolute;
    top: var(--s4);
    z-index: 4;
    padding: 0.3rem 0.6rem;
    font-family: var(--sans);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.11em;
    text-transform: uppercase;
    color: var(--ink-2);
    background: rgb(245 242 234 / 0.9);
    border: 1px solid var(--rule);
    pointer-events: none;
  }
  .era.now {
    left: var(--s4);
  }
  .era.then {
    right: var(--s4);
  }

  :global(.pin) {
    position: relative;
    padding: 0;
    appearance: none;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    border: 2.5px solid var(--paper);
    background: var(--ink-3);
    box-shadow: 0 1px 5px rgb(0 0 0 / 0.32);
    cursor: pointer;
    /* Never transition or set `transform` here: MapLibre positions a marker by
       rewriting its inline transform on every map move, so a transform
       transition makes pins lag and drift off their places while zooming or
       panning, and a stylesheet transform is overridden by the inline one
       anyway. The standalone `scale` property composes with MapLibre's
       transform instead of fighting it. */
    transition:
      scale 0.25s var(--ease),
      background 0.25s var(--ease);
  }
  /* The dot is 15px; the tap target must be 44. An invisible ring extends the
     hit area without changing how the pin looks on the map. */
  :global(.pin)::after {
    content: '';
    position: absolute;
    inset: -14px;
    border-radius: 50%;
  }
  :global(.pin:hover) {
    scale: 1.35;
  }
  :global(.pin.visited) {
    background: var(--c);
    opacity: 0.55;
  }
  :global(.pin.active) {
    background: var(--c);
    scale: 1.5;
    box-shadow:
      0 0 0 5px color-mix(in srgb, var(--c) 22%, transparent),
      0 2px 10px rgb(0 0 0 / 0.35);
  }
  /* At a declared simultaneity, two pins are live at once. They pulse together,
     because that is the argument. */
  :global(.pin.active.paired) {
    animation: pulse 1.9s var(--ease) infinite;
  }
  @keyframes pulse {
    0%,
    100% {
      box-shadow: 0 0 0 5px color-mix(in srgb, var(--c) 24%, transparent);
    }
    50% {
      box-shadow: 0 0 0 15px color-mix(in srgb, var(--c) 0%, transparent);
    }
  }

  .panel {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--paper-2);
    border-left: 1px solid var(--rule);
  }
  .panel header {
    flex: none;
    padding: var(--s5) var(--s5) var(--s4);
    border-bottom: 1px solid var(--rule);
  }
  .back {
    display: inline-block;
    margin-bottom: var(--s2);
    font-family: var(--sans);
    font-size: var(--step--1);
    color: var(--ink-3);
    text-decoration: none;
  }
  .back:hover {
    color: var(--ink);
  }
  .title {
    font-family: var(--sans);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--accent);
  }
  .byline {
    margin-top: var(--s2);
    font-family: var(--sans);
    font-size: 11px;
    color: var(--ink-3);
  }

  .strip {
    flex: none;
    display: flex;
    gap: 0.3rem;
    padding: var(--s3) var(--s5);
    overflow-x: auto;
    border-bottom: 1px solid var(--rule);
    scrollbar-width: none;
  }
  .strip::-webkit-scrollbar {
    display: none;
  }
  .tick {
    flex: none;
    min-width: 3.4rem;
    padding: 0.4rem 0.25rem 0.45rem;
    border: none;
    border-bottom: 2px solid transparent;
    background: none;
    cursor: pointer;
    font-family: var(--sans);
    font-size: 11px;
    font-weight: 700;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  .tick:hover {
    color: var(--ink);
  }
  .tick[aria-current] {
    color: var(--ink);
    border-bottom-color: var(--accent);
  }
  .dots {
    display: flex;
    justify-content: center;
    gap: 3px;
    margin-top: 0.3rem;
  }
  .dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--c);
  }

  .stops {
    flex: 1;
    overflow-y: auto;
    padding: var(--s5);
  }
  .simul {
    margin-bottom: var(--s5);
    padding: 0.65rem 0.8rem;
    border-left: 2px solid var(--accent);
    background: var(--accent-soft);
    font-family: var(--sans);
    font-size: 11.5px;
    line-height: 1.55;
    color: var(--ink-2);
  }
  .simul strong {
    color: var(--ink);
  }
  .stop + .stop {
    margin-top: var(--s6);
    padding-top: var(--s6);
    border-top: 1px solid var(--rule);
  }
  .stops :global(blockquote) {
    font-size: var(--step-0);
  }
  .stops .reference {
    margin-top: var(--s2);
    font-family: var(--sans);
    font-size: var(--step--1);
    font-style: italic;
    color: var(--ink-3);
  }

  .nav {
    flex: none;
    display: flex;
    gap: var(--s2);
    padding: var(--s4) var(--s5);
    border-top: 1px solid var(--rule);
    background: var(--paper);
  }
  .nav button,
  .nav .end-link {
    flex: 1;
    min-height: 44px;
    padding: 0.5rem;
    border: 1px solid var(--rule);
    background: var(--paper-2);
    color: var(--ink-2);
    font-family: var(--sans);
    font-size: 12px;
    cursor: pointer;
  }
  .nav button:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .pos {
    align-self: center;
    font-family: var(--sans);
    font-size: 11px;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .nav .primary {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
  }
  .nav .end-link {
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--ink);
    font-family: var(--sans);
    font-size: 12px;
    text-decoration: none;
    text-align: center;
  }
  .pos {
    max-width: 12rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .certainty-inline {
    margin-left: 0.5rem;
    padding: 0.05rem 0.4rem;
    border: 1px dotted var(--ink-3);
    border-radius: 999px;
    font-size: 0.68rem;
    font-variant-caps: all-small-caps;
    letter-spacing: 0.08em;
    color: var(--ink-2);
    white-space: nowrap;
  }
  .map-failed {
    position: absolute;
    inset: auto var(--s5) var(--s5) var(--s5);
    z-index: 6;
    padding: var(--s4) var(--s5);
    background: var(--paper-2);
    border: 1px solid var(--rule);
    font-family: var(--sans);
    font-size: var(--step--1);
    color: var(--ink-2);
  }
  .map-failed p + p {
    margin-top: var(--s2);
  }
  .tick {
    min-height: 44px;
  }

  @media (max-width: 900px) {
    .reader {
      grid-template-columns: 1fr;
      grid-template-rows: 45dvh 1fr;
    }
    .panel {
      border-left: none;
      border-top: 1px solid var(--rule);
    }
  }
</style>
