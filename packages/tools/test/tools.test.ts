import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { deg2num, isBlankTile, tileUrl, withRetry } from '../src/tiles.ts';
import { findPlaces } from '../src/places.ts';
import { toPlainText } from '../src/text.ts';

describe('withRetry', () => {
  // A no-op delay so the tests do not actually sleep between attempts.
  const noDelay = async () => {};

  it('returns the first non-null result without retrying', async () => {
    let calls = 0;
    const r = await withRetry(
      async () => {
        calls++;
        return 'ok';
      },
      3,
      noDelay,
    );
    expect(r).toBe('ok');
    expect(calls).toBe(1);
  });

  it('retries a transient null until a value arrives', async () => {
    let calls = 0;
    const r = await withRetry(
      async () => {
        calls++;
        return calls < 3 ? null : 'ok';
      },
      3,
      noDelay,
    );
    expect(r).toBe('ok');
    expect(calls).toBe(3);
  });

  it('gives up and returns null after exhausting the attempt budget', async () => {
    let calls = 0;
    const r = await withRetry(
      async () => {
        calls++;
        return null;
      },
      3,
      noDelay,
    );
    expect(r).toBeNull();
    expect(calls).toBe(3);
  });
});

describe('deg2num', () => {
  it('is monotonic in longitude', () => {
    expect(deg2num(51.5, -0.2, 16)[0]).toBeLessThan(deg2num(51.5, -0.1, 16)[0]);
  });

  it('increases y as latitude falls', () => {
    expect(deg2num(51.6, -0.1, 16)[1]).toBeLessThan(deg2num(51.4, -0.1, 16)[1]);
  });

  it('puts Greenwich at the centre of the world at z0', () => {
    const [x, y] = deg2num(0, 0, 1);
    expect(x).toBeCloseTo(1, 5);
    expect(y).toBeCloseTo(1, 5);
  });

  it('doubles resolution per zoom level', () => {
    const [x8] = deg2num(51.5, -0.14, 8);
    const [x9] = deg2num(51.5, -0.14, 9);
    expect(x9).toBeCloseTo(x8 * 2, 5);
  });
});

describe('tileUrl', () => {
  it('substitutes z/x/y and the retina suffix', () => {
    expect(tileUrl('https://t/{z}/{x}/{y}{r}.png', 16, 1, 2, true)).toBe('https://t/16/1/2@2x.png');
    expect(tileUrl('https://t/{z}/{x}/{y}{r}.png', 16, 1, 2, false)).toBe('https://t/16/1/2.png');
  });
});

describe('isBlankTile', () => {
  // Tiles as measured from Esri on 21 Dec 2026: the "Map data not yet
  // available" placeholder is 94.1% one grey, uniform ocean is 100% one
  // colour, and a real London street tile is 22.6% modal colour.
  async function tile(modalFraction: number): Promise<Buffer> {
    const size = 100;
    const data = Buffer.alloc(size * size * 3);
    for (let i = 0; i < size * size; i++) {
      const modal = i < size * size * modalFraction;
      // Non-modal pixels vary so they cannot form a second large block,
      // with the thousands of distinct colours a real street tile has.
      data[i * 3] = modal ? 204 : i % 256;
      data[i * 3 + 1] = modal ? 204 : Math.floor(i / 256) % 256;
      data[i * 3 + 2] = modal ? 204 : (i * 31) % 256;
    }
    return sharp(data, { raw: { width: size, height: size, channels: 3 } })
      .png()
      .toBuffer();
  }

  it('calls a uniform tile blank', async () => {
    expect(await isBlankTile(await tile(1))).toBe(true);
  });

  it('calls the placeholder-grey tile blank', async () => {
    expect(await isBlankTile(await tile(0.941))).toBe(true);
  });

  it('calls a street tile not blank', async () => {
    expect(await isBlankTile(await tile(0.226))).toBe(false);
  });

  it('calls a shaded-relief tile with no streets blank', async () => {
    // Esri over Pinsk at z16 (30 Dec 2026): relief only, ~20% modal
    // colour but just 55 distinct colours in the whole tile.
    const size = 100;
    const data = Buffer.alloc(size * size * 3);
    for (let i = 0; i < size * size; i++) {
      const shade = 200 + (i % 55);
      data[i * 3] = shade;
      data[i * 3 + 1] = shade;
      data[i * 3 + 2] = shade;
    }
    const relief = await sharp(data, { raw: { width: size, height: size, channels: 3 } })
      .png()
      .toBuffer();
    expect(await isBlankTile(relief)).toBe(true);
  });
});

describe('findPlaces', () => {
  const TEXT =
    "She walked up Bond Street and into Regent's Park. " +
    'Bond Street fascinated her. ' +
    'Later, at Hatchards, she read. ' +
    'The court was empty and the house was still.';

  const found = findPlaces(TEXT, ['Hatchards']);
  const byName = (n: string) => found.find((c) => c.name === n);

  it('finds a street by its place word', () => {
    expect(byName('Bond Street')?.mentions).toBe(2);
  });

  it('finds a bare place from the gazetteer', () => {
    expect(byName('Hatchards')).toBeDefined();
  });

  it('does not mistake a lone place word for a place', () => {
    // "the court", "the house": no capitalised name in front, so not places.
    expect(found.map((c) => c.name)).not.toContain('court');
    expect(found.map((c) => c.name)).not.toContain('The court');
    expect(found.map((c) => c.name)).not.toContain('house');
  });

  it('reports where in the text the place first appears', () => {
    const c = byName('Bond Street')!;
    expect(c.firstPosition).toBeGreaterThan(0);
    expect(c.firstPosition).toBeLessThan(1);
  });

  it('proposes the sentence containing the mention', () => {
    expect(byName('Hatchards')?.proposedPassage).toContain('Hatchards');
  });

  it('normalises curly apostrophes so places match across editions', () => {
    expect(findPlaces('She entered Regent’s Park.').some((c) => c.name === "Regent's Park")).toBe(
      true,
    );
  });
});

describe('extractBodyMatter', () => {
  // Standard Ebooks nests chapter sections inside part sections. A non-greedy
  // <section>…</section> match stops at the first nested close, which silently
  // kept one chapter per part: 185k characters of Crime and Punishment instead
  // of 1.1M. Every position derived from that text would have been wrong, and
  // nothing would have failed.
  const HTML = `
    <body>
      <section id="titlepage" epub:type="frontmatter titlepage"><p>Boilerplate.</p></section>
      <section id="imprint" epub:type="frontmatter imprint"><p>Standard Ebooks volunteers.</p></section>
      <section id="part-1" epub:type="bodymatter part">
        <section id="ch-1" epub:type="chapter"><p>FIRST CHAPTER.</p></section>
        <section id="ch-2" epub:type="chapter"><p>SECOND CHAPTER.</p></section>
      </section>
      <section id="part-2" epub:type="bodymatter part">
        <section id="ch-3" epub:type="chapter"><p>THIRD CHAPTER.</p></section>
      </section>
      <section id="colophon" epub:type="backmatter colophon"><p>Colophon.</p></section>
    </body>`;

  const text = toPlainText(HTML);

  it('keeps every chapter, not just the first of each part', () => {
    expect(text).toContain('FIRST CHAPTER');
    expect(text).toContain('SECOND CHAPTER');
    expect(text).toContain('THIRD CHAPTER');
  });

  it('drops the front matter, so a quote cannot match the boilerplate', () => {
    expect(text).not.toContain('Boilerplate');
    expect(text).not.toContain('Standard Ebooks volunteers');
  });

  it('drops the back matter, so position is not skewed by the colophon', () => {
    expect(text).not.toContain('Colophon');
  });
});
