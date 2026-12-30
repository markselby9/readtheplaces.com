import { expect, test } from '@playwright/test';

/**
 * The reader is the only island in the site. These tests guard the three things
 * that actually broke while it was being built.
 */

test('the noon simultaneity fires, and does not fire at ten', async ({ page }) => {
  await page.goto('/mrs-dalloway/read/');

  // At ten, Clarissa's doorstep and Big Ben share a label. Same character, two
  // hundred metres apart. An early version of the reader wrongly announced that as
  // a simultaneity, because it keyed off group size instead of the data.
  // Ticks are named "Stop N: …"; pins are "Go to …", so anchor on the tick.
  await page
    .getByRole('button', { name: /^Stop \d+: Clarissa's house, Westminster \(10:00\)/ })
    .click();
  await expect(page.locator('.simul')).toHaveCount(0);

  await page.getByRole('button', { name: /^Stop \d+: .*green dress.*\(12:00\)/ }).click();
  await expect(page.locator('.simul')).toBeVisible();
  await expect(page.locator('.stops .stop')).toHaveCount(2);
  // Place names also appear in the aria-live announcement ("Stop 10 of 14:
  // Westminster: the green dress and …"), so match the headings, not text.
  await expect(page.getByRole('heading', { name: 'Westminster: the green dress' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Harley Street: the appointment' })).toBeVisible();
});

test('the map actually fills the stage at tablet size', async ({ browser }) => {
  // Regression (Imperium, 30 Dec 2026): the container was sized by a .map
  // class rule, but MapLibre's own .maplibregl-map rule (position: relative)
  // is bundled later at equal specificity and won. The container collapsed
  // to zero height and clipped its canvas, pins and controls, leaving a
  // blank paper stage whose DOM looked perfectly healthy — every other
  // reader test passed. Only a bounding box tells the truth.
  const context = await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const page = await context.newPage();
  await page.goto('/imperium/read/');
  await page.waitForSelector('.pin');

  const stage = await page.locator('#stage').boundingBox();
  const map = await page.locator('#map-now').boundingBox();
  const canvas = await page.locator('#map-now canvas').boundingBox();
  expect(stage).not.toBeNull();
  expect(map).not.toBeNull();
  expect(canvas).not.toBeNull();
  expect(map!.width).toBeGreaterThan(stage!.width * 0.95);
  expect(map!.height).toBeGreaterThan(stage!.height * 0.95);
  expect(canvas!.width).toBeGreaterThan(stage!.width * 0.95);
  expect(canvas!.height).toBeGreaterThan(stage!.height * 0.95);

  // Controls live inside the container, so a collapsed container clips them
  // even though they exist and are "visible" to the accessibility tree.
  const zoom = await page.getByRole('button', { name: 'Zoom in' }).boundingBox();
  expect(zoom).not.toBeNull();
  expect(zoom!.x).toBeGreaterThanOrEqual(stage!.x);
  expect(zoom!.x + zoom!.width).toBeLessThanOrEqual(stage!.x + stage!.width + 1);
  expect(zoom!.y).toBeGreaterThanOrEqual(stage!.y);
  expect(zoom!.y + zoom!.height).toBeLessThanOrEqual(stage!.y + stage!.height + 1);

  await context.close();
});

test('pins exist on both maps, so they survive the wipe seam', async ({ page }) => {
  // A marker lives inside its own map's container, and the historical map paints
  // above the modern one. A pin added only to the modern map vanishes wherever
  // the historical map covers it.
  await page.goto('/mrs-dalloway/read/');
  await page.waitForSelector('.pin');

  await expect(page.locator('.pin')).toHaveCount(30); // 15 waypoints × 2 maps
});

test('both pins pulse at a declared simultaneity', async ({ page }) => {
  await page.goto('/mrs-dalloway/read/');
  await page.waitForSelector('.pin');

  await page.getByRole('button', { name: /^Stop \d+: .*green dress.*\(12:00\)/ }).click();
  await expect(page.locator('.pin.active.paired')).toHaveCount(4); // 2 waypoints × 2 maps
});

test('the passage renders even when WebGL is unavailable', async ({ browser }) => {
  // The map is an illustration of the text. The text must never wait for it.
  const context = await browser.newContext();
  await context.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });

  const page = await context.newPage();
  await page.goto('/mrs-dalloway/read/');

  await expect(page.getByText('buy the flowers herself')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next stop →' })).toBeEnabled();
  // And the stage must say the map died, not sit blank: MapLibre's
  // constructor throws on WebGL failure before any error handler exists,
  // which once left a silent paper-coloured pane (Imperium, 30 Dec 2026).
  await expect(page.locator('.map-failed')).toBeVisible();

  await context.close();
});

test('the wipe handle is keyboard operable', async ({ page }) => {
  await page.goto('/mrs-dalloway/read/');

  // The handle's key listener is wired on mount; a pin only exists once mount
  // has run, so this waits out the hydration race the keypress could otherwise
  // land inside.
  await page.waitForSelector('.pin');

  const handle = page.getByRole('slider', { name: /Compare the modern map/ });
  await handle.focus();
  const before = await handle.getAttribute('aria-valuenow');

  await page.keyboard.press('ArrowLeft');
  await expect(handle).not.toHaveAttribute('aria-valuenow', before!);
});

test('arrow keys move through the novel', async ({ page }) => {
  await page.goto('/mrs-dalloway/read/');
  await expect(page.getByRole('heading', { name: "Clarissa's house, Westminster" })).toBeVisible();

  // The island's window key handler is attached on mount, and a pin only exists
  // once mount has run. Without this the keypress can land before hydration.
  await page.waitForSelector('.pin');

  // One place per stop: Big Ben is its own stop now, not folded into the
  // doorstep's 10:00 group, so the first step lands there.
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('heading', { name: 'Big Ben' })).toBeVisible();
});

test('the reader offers a clear way back to the book', async ({ page }) => {
  await page.goto('/mrs-dalloway/read/');
  const back = page.getByRole('link', { name: /Back to the book/ });
  await expect(back).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(/\/mrs-dalloway\/$/);
});

test('the reader shows overall progress and advances it', async ({ page }) => {
  await page.goto('/mrs-dalloway/read/');
  await page.waitForSelector('.pin');

  const pos = page.locator('.pos');
  await expect(pos).toHaveText(/Stop 1 of \d+/);
  await page.getByRole('button', { name: /Next stop/ }).click();
  await expect(pos).toHaveText(/Stop 2 of \d+/);
});

test('the map does not fly when the reader asks for reduced motion', async ({ browser }) => {
  // With reduced motion, camera moves are instant (duration 0), so the heading
  // and pins are still there and nothing animates for 1.5s on every step.
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/mrs-dalloway/read/');
  await page.waitForSelector('.pin');
  await page.getByRole('button', { name: /Next stop/ }).click();
  await expect(page.getByRole('heading', { name: 'Big Ben' })).toBeVisible();
  await context.close();
});

test('a coarse progress label does not collapse a book into two stops', async ({ page }) => {
  // The Stranger's six places carry only "Part One"/"Part Two". Grouping by
  // label made the reader offer "Stop 1 of 2" with four pins as one moment.
  await page.goto('/the-stranger/read/');
  await expect(page.locator('.pos')).toHaveText(/Stop 1 of 6/);
  await expect(page.locator('.stops .stop')).toHaveCount(1);
});

test('?stop= deep-links into the reader at that place, and the URL follows', async ({ page }) => {
  await page.goto('/the-stranger/read/?stop=beach-west-of-algiers');
  await expect(page.getByRole('heading', { name: 'The beach beyond the bay' })).toBeVisible();
  await expect(page.locator('.pos')).toHaveText(/Stop 4 of 6/);

  await page.waitForSelector('.pin');
  await page.getByRole('button', { name: /Next stop/ }).click();
  await expect(page).toHaveURL(/stop=palais-de-justice-algiers/);
});

test('the wipe slider keeps its arrow keys', async ({ page }) => {
  await page.goto('/mrs-dalloway/read/');
  await page.waitForSelector('.pin');
  const handle = page.getByRole('slider', { name: /Compare the modern map/ });
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  // Wipe moved; the stop did not.
  await expect(page.locator('.pos')).toHaveText(/Stop 1 of/);
});
