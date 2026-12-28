import { describe, expect, it } from 'vitest';
import { surnameKey } from '../src/lib/names.ts';

describe('surnameKey', () => {
  it('sorts authors by surname, the way a reader scans', () => {
    const authors = ['Virginia Woolf', 'Albert Camus', 'Jane Austen', 'Fyodor Dostoevsky'];
    expect([...authors].sort((a, b) => surnameKey(a).localeCompare(surnameKey(b)))).toEqual([
      'Jane Austen',
      'Albert Camus',
      'Fyodor Dostoevsky',
      'Virginia Woolf',
    ]);
  });
});
