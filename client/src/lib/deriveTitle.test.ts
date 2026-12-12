import { describe, expect, it } from 'vitest';
import { deriveTitle } from './deriveTitle';

describe('deriveTitle', () => {
  it('uses a heading as the first line', () => {
    expect(deriveTitle('<h1>Q3 <strong>plan</strong></h1><p>Body text</p>')).toBe('Q3 plan');
  });

  it('skips leading empty paragraphs', () => {
    expect(deriveTitle('<p></p><p>   </p><p><br></p><p>Meeting notes</p><p>more</p>')).toBe('Meeting notes');
  });

  it('uses the first list item when a list comes first', () => {
    expect(deriveTitle('<ul><li><p>Buy milk</p></li><li><p>Eggs</p></li></ul>')).toBe('Buy milk');
  });

  it('returns null for an empty document', () => {
    expect(deriveTitle('')).toBeNull();
    expect(deriveTitle('<p></p>')).toBeNull();
    expect(deriveTitle('<p>&nbsp;</p><h2></h2>')).toBeNull();
  });

  it('truncates to 100 characters', () => {
    const title = deriveTitle(`<p>${'a'.repeat(150)}</p>`);
    expect(title).toBe('a'.repeat(100));
  });

  it('splits on <br> and decodes entities', () => {
    expect(deriveTitle('<p>Tom &amp; Jerry&#39;s<br>second line</p>')).toBe("Tom & Jerry's");
  });
});
