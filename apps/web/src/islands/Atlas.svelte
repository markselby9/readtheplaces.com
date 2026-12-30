<script lang="ts">
  import { onMount } from 'svelte';
  import maplibregl from 'maplibre-gl';
  import 'maplibre-gl/dist/maplibre-gl.css';
  import { modernStyle } from '../lib/mapstyle';
  import type { WaypointCollection } from '../lib/atlas';

  // The whole corpus on one map. Unlike the reader, this draws every waypoint of
  // every book at once, so it cannot reuse the per-book baked plates; it loads
  // the raw points as a single clustered GeoJSON source instead.

  const PAPER = '#F5F2EA';
  const INK = '#4a453d';

  let count = $state<number | null>(null);
  let failed = $state(false);

  const reduceMotion =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Our data is CI-verified, but a popup still builds HTML from strings, so escape.
  function esc(s: string): string {
    return s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  }

  onMount(() => {
    let destroyed = false;

    // The map is created synchronously, the moment the container is laid out.
    // Creating it after an `await` (e.g. behind the data fetch) leaves it in a
    // broken sizing state during hydration and the 'load' event can be missed,
    // so the data is fetched in parallel and joined inside the load handler.
    // Guarded construction: when WebGL context creation fails, MapLibre's
    // constructor throws before any error handler exists, which used to
    // leave a silent blank stage instead of the failure notice.
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: 'map-atlas',
        style: modernStyle(),
        center: [-2, 40],
        zoom: 2,
        attributionControl: false,
      });
    } catch {
      failed = true;
      return;
    }
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    // maplibre only tracks the window resize event, not the container's own size.
    // At hydration the container can still be mid-layout, so the map bakes a wrong
    // canvas size and never re-syncs — a dead strip on one side, and pins that
    // drift on zoom because the transform's size no longer matches the canvas.
    // A ResizeObserver fires an initial callback with the settled size and again
    // on every later change, keeping the canvas and transform in step.
    const container = document.getElementById('map-atlas')!;
    const resize = new ResizeObserver(() => map.resize());
    resize.observe(container);

    const data = fetch('/waypoints.geojson').then((r) => {
      if (!r.ok) throw new Error(`waypoints.geojson ${r.status}`);
      return r.json() as Promise<WaypointCollection>;
    });
    data.then(
      (fc) => {
        count = fc.features.length;
      },
      () => {
        failed = true;
      },
    );

    map.on('error', () => {
      if (count === null) failed = true;
    });

    map.on('load', async () => {
      let fc: WaypointCollection;
      try {
        fc = await data;
      } catch {
        failed = true;
        return;
      }
      if (destroyed) return;
      map.addSource('waypoints', {
        type: 'geojson',
        data: fc as unknown as GeoJSON.FeatureCollection,
        cluster: true,
        clusterRadius: 48,
        clusterMaxZoom: 14,
      });

      map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'waypoints',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': INK,
          'circle-opacity': 0.85,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': PAPER,
          'circle-radius': ['step', ['get', 'point_count'], 14, 25, 18, 100, 24, 500, 32],
        },
      });

      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'waypoints',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 12,
        },
        paint: { 'text-color': PAPER },
      });

      // A 6px dot is a 12px tap target. An invisible fat circle underneath
      // takes the clicks; the visible dot stays an illustration.
      map.addLayer({
        id: 'unclustered-hit',
        type: 'circle',
        source: 'waypoints',
        filter: ['!', ['has', 'point_count']],
        paint: { 'circle-radius': 18, 'circle-opacity': 0 },
      });

      map.addLayer({
        id: 'unclustered-point',
        type: 'circle',
        source: 'waypoints',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': ['coalesce', ['get', 'color'], INK],
          'circle-radius': 6,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': PAPER,
        },
      });

      // Open the corpus at a frame that holds every point.
      const bounds = new maplibregl.LngLatBounds();
      for (const f of fc.features) bounds.extend(f.geometry.coordinates as [number, number]);
      if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 48, maxZoom: 11, duration: 0 });

      const hover = new maplibregl.Popup({
        closeButton: false,
        closeOnClick: false,
        offset: 12,
      });
      // Clicking a place used to teleport to stop 1 of an unidentified book.
      // Now it opens a card that says what the place is, how sure we are, and
      // offers the two honest destinations: the reader at this place, or the
      // book page. Essential on touch, where there is no hover to identify.
      const card = new maplibregl.Popup({ closeButton: true, offset: 14, maxWidth: '300px' });

      map.on('click', 'clusters', (e) => {
        const f = map.queryRenderedFeatures(e.point, { layers: ['clusters'] })[0];
        if (!f) return;
        const id = f.properties!.cluster_id as number;
        const src = map.getSource('waypoints') as maplibregl.GeoJSONSource;
        src.getClusterExpansionZoom(id).then((zoom) => {
          map.easeTo({
            center: (f.geometry as GeoJSON.Point).coordinates as [number, number],
            zoom,
            duration: reduceMotion ? 0 : 500,
          });
        });
      });

      map.on('click', 'unclustered-hit', (e) => {
        const f = e.features?.[0];
        if (!f) return;
        hover.remove();
        const p = f.properties as {
          name: string;
          title: string;
          author: string;
          city: string;
          certainty: string;
          slug: string;
          href: string;
        };
        const certainty =
          p.certainty === 'explicit'
            ? 'Named in the book'
            : `${p.certainty.replace('_', ' ')} place — see the note`;
        card
          .setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
          .setHTML(
            `<strong>${esc(p.name)}</strong>` +
              `<span class="card-book">${esc(p.title)} · ${esc(p.author)}</span>` +
              `<span>${esc(p.city)} · ${esc(certainty)}</span>` +
              `<span class="card-actions"><a href="${esc(p.href)}">Read from here →</a>` +
              `<a href="/${esc(p.slug)}/">Book page</a></span>`,
          )
          .addTo(map);
      });

      map.on('mouseenter', 'unclustered-hit', (e) => {
        map.getCanvas().style.cursor = 'pointer';
        const f = e.features?.[0];
        if (!f) return;
        const p = f.properties as { name: string; title: string; city: string };
        hover
          .setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
          .setHTML(`<strong>${esc(p.name)}</strong><span>${esc(p.title)} · ${esc(p.city)}</span>`)
          .addTo(map);
      });
      map.on('mouseleave', 'unclustered-hit', () => {
        map.getCanvas().style.cursor = '';
        hover.remove();
      });
      map.on('mouseenter', 'clusters', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'clusters', () => {
        map.getCanvas().style.cursor = '';
      });
    });

    // Svelte runs the returned function on destroy. `destroyed` stops the async
    // load handler from touching a map that has already been torn down.
    return () => {
      destroyed = true;
      resize.disconnect();
      map.remove();
    };
  });
</script>

<div class="atlas">
  <div id="map-atlas"></div>
  <div class="caption">
    <a class="home" href="/">← Read the Places</a>
    <p>
      {#if failed}
        The atlas data could not load. <a href="/browse/">Browse the books instead →</a>
      {:else if count === null}
        Loading the whole atlas…
      {:else}
        {count.toLocaleString()} places across every mapped book. Tap a pin to see its place; clusters
        zoom in. Prefer a list? <a href="/browse/">Browse by city, author or era</a>.
      {/if}
    </p>
  </div>
</div>

<style>
  .atlas {
    position: fixed;
    inset: 0;
  }
  #map-atlas {
    position: absolute;
    inset: 0;
  }
  .caption {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    margin: var(--s3, 0.75rem);
    padding: var(--s2, 0.5rem) var(--s3, 0.75rem);
    max-width: min(28rem, calc(100vw - 2rem));
    background: color-mix(in srgb, #f5f2ea 92%, transparent);
    border: 1px solid rgba(74, 69, 61, 0.18);
    border-radius: 4px;
    backdrop-filter: blur(4px);
    font-family: var(--sans, system-ui);
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  }
  .caption .home {
    display: inline-block;
    font-weight: 600;
    color: var(--ink, #2b2822);
    text-decoration: none;
    margin-bottom: 0.15rem;
  }
  .caption .home:hover {
    text-decoration: underline;
  }
  .caption p {
    margin: 0;
    font-size: var(--step--1, 0.875rem);
    color: var(--ink-3, #4a453d);
    line-height: 1.3;
  }
  :global(.maplibregl-popup-content) {
    font-family: var(--sans, system-ui);
    padding: 0.4rem 0.6rem;
    border-radius: 4px;
  }
  :global(.maplibregl-popup-content strong) {
    display: block;
    font-size: 0.9rem;
    color: #2b2822;
  }
  :global(.maplibregl-popup-content span) {
    display: block;
    font-size: 0.78rem;
    color: #6b655c;
  }
  :global(.maplibregl-popup-content .card-book) {
    font-style: italic;
    color: #4a453d;
  }
  :global(.maplibregl-popup-content .card-actions) {
    display: flex;
    gap: 1rem;
    margin-top: 0.45rem;
    font-size: 0.85rem;
    font-weight: 600;
  }
  :global(.maplibregl-popup-content .card-actions a) {
    color: #40634a;
    padding-block: 0.35rem;
  }
  .caption a {
    color: var(--ink-2, #4a453d);
  }
</style>
