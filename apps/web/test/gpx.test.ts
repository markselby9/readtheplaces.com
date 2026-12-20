import { describe, expect, it } from 'vitest';
import { bookGpx } from '../src/lib/gpx.ts';
import type { LoadedBook } from '../src/lib/books.ts';

// A minimal LoadedBook: only the fields the GPX builder reads.
function loaded(waypoints: object[]): LoadedBook {
  return {
    slug: 'mrs-dalloway',
    book: { title: 'Mrs Dalloway', author: 'Virginia Woolf' },
    waypoints,
  } as unknown as LoadedBook;
}

const wp = (over: object) => ({
  name: 'Bond Street',
  coords: [-0.1435, 51.5079],
  progressLabel: '12:00',
  note: 'Clarissa buys flowers.',
  placeCertainty: 'explicit',
  ...over,
});

describe('bookGpx', () => {
  it('emits numbered waypoints in narrative order with lat/lon the right way round', () => {
    const gpx = bookGpx(loaded([wp({}), wp({ name: 'Kew', coords: [-0.287, 51.478] })]));
    expect(gpx).toContain('<wpt lat="51.5079" lon="-0.1435">');
    expect(gpx).toContain('<name>1. Bond Street</name>');
    expect(gpx).toContain('<name>2. Kew</name>');
    expect(gpx.indexOf('Bond Street')).toBeLessThan(gpx.indexOf('Kew'));
  });

  it('labels a non-explicit identification instead of presenting a bare pin', () => {
    const gpx = bookGpx(
      loaded([
        wp({
          placeCertainty: 'inferred',
          certaintyNote: 'The house itself is unplaced; the pin marks the street.',
        }),
      ]),
    );
    expect(gpx).toContain('Identification: inferred.');
    expect(gpx).toContain('the pin marks the street');
  });

  it('escapes XML in contributor-authored strings', () => {
    const gpx = bookGpx(loaded([wp({ name: 'A & B <corner>', note: '5 > 3 & "quoted"' })]));
    expect(gpx).toContain('A &amp; B &lt;corner&gt;');
    expect(gpx).toContain('5 &gt; 3 &amp; &quot;quoted&quot;');
    expect(gpx).not.toContain('<corner>');
  });
});
