import { describe, expect, it } from 'vitest';
import { money } from '@/lib/categories';
import { extractUrl, guessCategory, isTikTok, parseJSON, tiktokId, titleFromCaption } from '@/lib/text';

describe('extractUrl', () => {
  it('pulls the link out of TikTok share text', () => {
    expect(extractUrl('Check out this video! https://vm.tiktok.com/ZNabc123/ #fyp')).toBe(
      'https://vm.tiktok.com/ZNabc123/',
    );
  });
  it('drops trailing punctuation and handles no link', () => {
    expect(extractUrl('see https://example.com/a).')).toBe('https://example.com/a');
    expect(extractUrl('no link here')).toBeNull();
    expect(extractUrl(null)).toBeNull();
  });
});

describe('TikTok helpers', () => {
  it('reads the video id from a URL or embed HTML', () => {
    expect(tiktokId('https://www.tiktok.com/@foodie/video/7301234567890123456?lang=en')).toBe('7301234567890123456');
    expect(tiktokId('x', '<blockquote data-video-id="7301234567890123456">')).toBe('7301234567890123456');
    expect(tiktokId('https://www.tiktok.com/@foodie')).toBeNull();
  });
  it('recognises TikTok hosts only', () => {
    expect(isTikTok('https://vm.tiktok.com/abc')).toBe(true);
    expect(isTikTok('https://www.tiktok.com/@a/video/1')).toBe(true);
    expect(isTikTok('https://example.com/tiktok.com')).toBe(false);
    expect(isTikTok('not a url')).toBe(false);
  });
});

describe('guessCategory', () => {
  it.each([
    ['Best ramen in Soho 🍜 #foodie', 'restaurants'],
    ['3 day itinerary for Lisbon #travel', 'travel'],
    ['easy recipe for a cosy night in', 'home'],
    ['sunset hike in the Peak District', 'outdoors'],
    ['pottery workshop for couples', 'activities'],
    ['???', 'activities'],
  ])('%s → %s', (text, cat) => expect(guessCategory(text)).toBe(cat));
});

describe('titleFromCaption', () => {
  it('strips hashtags, mentions and emoji', () => {
    expect(titleFromCaption('Best ramen in Soho 🍜 #foodie #london @someone')).toBe('Best ramen in Soho');
  });
  it('shortens long captions on a word boundary', () => {
    const t = titleFromCaption('word '.repeat(30));
    expect(t.length).toBeLessThanOrEqual(58);
    expect(t.endsWith('…')).toBe(true);
  });
  it('falls back to the author', () => {
    expect(titleFromCaption('#fyp', 'sam')).toBe('Saved TikTok from @sam');
    expect(titleFromCaption('')).toBe('Saved idea');
  });
});

describe('parseJSON', () => {
  it('finds JSON inside a chatty reply', () => {
    expect(parseJSON('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJSON('[1,2]')).toEqual([1, 2]);
  });
  it('returns null for no or broken JSON', () => {
    expect(parseJSON('nothing')).toBeNull();
    expect(parseJSON('{oops}')).toBeNull();
  });
});

describe('money', () => {
  it('maps cost to pound signs, clamped', () => {
    expect([money(1), money(2), money(3), money(0), money(9)]).toEqual(['£', '££', '£££', '£', '£££']);
  });
});
