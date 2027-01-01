import { expect, test } from '@playwright/test';

/**
 * Search engines are the distribution channel.
 *
 * The project grows through individual shareable walks, so a walk page that is
 * invisible to search or ugly in a link preview is a walk nobody reads. These
 * tests guard the things that make it findable, and the one thing that makes it
 * honest.
 */

async function jsonLd(page: import('@playwright/test').Page): Promise<unknown[]> {
  return page.$$eval('script[type="application/ld+json"]', (nodes) =>
    nodes.map((n) => JSON.parse(n.textContent ?? '{}')),
  );
}

test('every page has a unique title, a description and a canonical', async ({ page }) => {
  for (const path of ['/', '/mrs-dalloway/', '/places/london/', '/ulysses/']) {
    await page.goto(path);

    await expect(page).toHaveTitle(/.{20,70}/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{50,200}/);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveCount(1);
  }
});

test('a walk page describes itself as a Book and an ItemList of Places', async ({ page }) => {
  await page.goto('/mrs-dalloway/');
  const blocks = await jsonLd(page);

  const graph = (blocks.find((b) => '@graph' in (b as object)) as { '@graph': never[] })['@graph'];
  const types = graph.map((n: { '@type': string }) => n['@type']);

  expect(types).toContain('Book');
  expect(types).toContain('ItemList');

  const list = graph.find((n: { '@type': string }) => n['@type'] === 'ItemList') as {
    numberOfItems: number;
  };
  expect(list.numberOfItems).toBe(15);
});

test('coordinates are only asserted where the book actually gives them', async ({ page }) => {
  // Clarissa's house is inferred: Woolf never gives an address. Handing a search
  // engine a precise latitude for it would be lying in a format built for
  // machines to trust, which is worse than lying to a person.
  await page.goto('/mrs-dalloway/');
  const blocks = await jsonLd(page);

  const graph = (blocks.find((b) => '@graph' in (b as object)) as { '@graph': never[] })['@graph'];
  const list = graph.find((n: { '@type': string }) => n['@type'] === 'ItemList') as {
    itemListElement: Array<{ item: { name: string; geo?: unknown } }>;
  };

  const pinned = list.itemListElement.filter((e) => e.item.geo);
  const named = list.itemListElement.filter((e) => !e.item.geo);

  expect(pinned.length).toBeGreaterThan(0);
  expect(named.length).toBeGreaterThan(0);

  // Big Ben is named in the text, so it is pinned.
  expect(pinned.map((e) => e.item.name)).toContain('Big Ben');
  // Clarissa's house is not, so it is named but not pinned.
  expect(named.map((e) => e.item.name)).toContain("Clarissa's house, Westminster");
});

test('breadcrumbs link a book up to its city', async ({ page }) => {
  await page.goto('/mrs-dalloway/');

  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'London', exact: true })).toBeVisible();

  const blocks = await jsonLd(page);
  const crumbs = blocks.find((b) => (b as { '@type': string })['@type'] === 'BreadcrumbList') as {
    itemListElement: unknown[];
  };
  expect(crumbs.itemListElement).toHaveLength(3);
});

test('a city hub gathers every novel set there', async ({ page }) => {
  await page.goto('/places/london/');

  await expect(page.getByRole('heading', { level: 1 })).toContainText('London');
  // Mrs Dalloway is mapped; A Christmas Carol, Oliver Twist and the rest are stubs.
  await expect(page.getByRole('link', { name: /Mrs Dalloway/ })).toBeVisible();
  await expect(page.locator('.books li').first()).toBeVisible();
});

test('a book credits its author with a link to their hub', async ({ page }) => {
  await page.goto('/mrs-dalloway/');
  const link = page.getByRole('link', { name: 'Virginia Woolf' });
  await expect(link).toHaveAttribute('href', '/authors/virginia-woolf/');
});

test('an author hub shares as a rich card, not bare text', async ({ page, request }) => {
  await page.goto('/authors/virginia-woolf/');

  const og = page.locator('meta[property="og:image"]');
  await expect(og).toHaveCount(1);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    'content',
    'summary_large_image',
  );

  // The card must actually render, not just be promised in a meta tag. og:image
  // is an absolute (production) URL, so fetch its path against the test server.
  const res = await request.get(new URL((await og.getAttribute('content'))!).pathname);
  expect(res.ok()).toBe(true);
  expect(res.headers()['content-type']).toContain('image/png');
});

test('a city hub shares as a rich card, not bare text', async ({ page, request }) => {
  // City hubs are the search landing pages; they were the last hub type with
  // no og:image, so a shared /places/… link previewed as plain text.
  await page.goto('/places/london/');

  const og = page.locator('meta[property="og:image"]');
  await expect(og).toHaveCount(1);
  await expect(og).toHaveAttribute('content', /\/og\/places\/london\.png$/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    'content',
    'summary_large_image',
  );

  const res = await request.get(new URL((await og.getAttribute('content'))!).pathname);
  expect(res.ok()).toBe(true);
  expect(res.headers()['content-type']).toContain('image/png');
});

test('country and era hubs share as rich cards, not bare text', async ({ page, request }) => {
  // The last hub types with no og:image: a shared /countries/… or /eras/…
  // link previewed as plain text while books, authors and cities had cards.
  for (const [hub, card] of [
    ['/countries/gb/', /\/og\/countries\/gb\.png$/],
    ['/eras/20th-century/', /\/og\/eras\/20th-century\.png$/],
  ] as const) {
    await page.goto(hub);

    const og = page.locator('meta[property="og:image"]');
    await expect(og).toHaveCount(1);
    await expect(og).toHaveAttribute('content', card);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );

    const res = await request.get(new URL((await og.getAttribute('content'))!).pathname);
    expect(res.ok()).toBe(true);
    expect(res.headers()['content-type']).toContain('image/png');
  }
});

test('home, browse, map and contribute share as rich cards, not bare text', async ({
  page,
  request,
}) => {
  // The site pages: browse, map and contribute once previewed as plain text,
  // and the homepage borrowed the Mrs Dalloway card, previewing as one novel.
  for (const [path, card] of [
    ['/', /\/og\/home\.png$/],
    ['/browse/', /\/og\/browse\.png$/],
    ['/map/', /\/og\/map\.png$/],
    ['/contribute/', /\/og\/contribute\.png$/],
  ] as const) {
    await page.goto(path);

    const og = page.locator('meta[property="og:image"]');
    await expect(og).toHaveCount(1);
    await expect(og).toHaveAttribute('content', card);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );

    const res = await request.get(new URL((await og.getAttribute('content'))!).pathname);
    expect(res.ok()).toBe(true);
    expect(res.headers()['content-type']).toContain('image/png');
  }
});

test('the atlas map has a heading, a main landmark and Map structured data', async ({ page }) => {
  // /map/ is a full-viewport island: it shipped with no h1, no #main (so the
  // skip link pointed nowhere) and no JSON-LD — the one indexable page a
  // search engine could not file as anything.
  await page.goto('/map/');

  await expect(page.locator('main#main')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toContainText('real places');

  const blocks = await jsonLd(page);
  const types = blocks.map((b) => (b as { '@type': string })['@type']);
  expect(types).toContain('Map');
  expect(types).toContain('BreadcrumbList');
});

test('the reader and the 404 keep the skip link honest', async ({ page }) => {
  // Base.astro puts a "Skip to content" link to #main on every page. The
  // reader and the 404 were the last page types with no main landmark, so
  // the link pointed nowhere there — and the reader is the page a keyboard
  // user most needs to skip into.
  for (const path of ['/mrs-dalloway/read/', '/not-a-place-we-know/']) {
    await page.goto(path);

    await expect(page.locator('a.skip')).toHaveAttribute('href', '#main');
    await expect(page.locator('main#main')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveCount(1);
  }
});

test('the page heading sits inside the main landmark', async ({ page }) => {
  // The masthead used to render outside <main> on every page type but the
  // reader and the 404, so the skip link jumped past the h1 and the
  // standfirst, and a screen-reader user landing on the main landmark
  // started mid-page with no heading. One main, heading inside it.
  for (const path of [
    '/',
    '/mrs-dalloway/',
    '/places/london/',
    '/browse/',
    '/authors/virginia-woolf/',
    '/commons/',
    '/contribute/',
  ]) {
    await page.goto(path);

    await expect(page.locator('main#main')).toHaveCount(1);
    await expect(page.locator('main#main h1')).toHaveCount(1);
  }
});

test('contribute never promises open books that are not there', async ({ page }) => {
  // With every listed book mapped, this page used to read "0 books are listed
  // and waiting" and link to a homepage section that no longer renders.
  await page.goto('/contribute/');

  await expect(page.locator('body')).not.toContainText('0 books are listed');
  await expect(page.locator('a[href="/#open"]')).toHaveCount(
    (await page.locator('body').innerText()).includes('listed and waiting') ? 1 : 0,
  );
});

test('robots.txt points at the sitemap', async ({ request }) => {
  const res = await request.get('/robots.txt');
  expect(res.ok()).toBe(true);
  expect(await res.text()).toContain('Sitemap: https://readtheplaces.com/sitemap-index.xml');
});

test('the sitemap lists every book and city', async ({ request }) => {
  const res = await request.get('/sitemap-0.xml');
  const xml = await res.text();

  expect(xml).toContain('/mrs-dalloway/');
  expect(xml).toContain('/crime-and-punishment/');
  expect(xml).toContain('/ulysses/');
  expect(xml).toContain('/places/london/');
});

test('the reader is noindexed and out of the sitemap', async ({ page, request }) => {
  // /book/read/ duplicates the book page behind an interactive map. Asking
  // search engines to rank both splits the signal; the book page is canonical.
  await page.goto('/mrs-dalloway/read/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

  const res = await request.get('/sitemap-0.xml');
  expect(await res.text()).not.toContain('/read/');
});
