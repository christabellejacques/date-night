import { describe, expect, it } from 'vitest';
import { IdeaCreate, IdeaPatch, ModelIdea } from '@/lib/validation';

describe('IdeaCreate', () => {
  it('fills defaults and drops unknown fields', () => {
    const out = IdeaCreate.parse({ title: '  Picnic   in the park ', evil: 1 });
    expect(out).toEqual({
      title: 'Picnic in the park',
      cat: 'activities',
      cost: 2,
      note: '',
      location: '',
      url: null,
      source: null,
      thumb: null,
      author: null,
      video_id: null,
      fav: false,
      done: false,
      done_at: null,
      photo: null,
      photo_credit: null,
      photo_credit_url: null,
    });
  });
  it('replaces bad optional values instead of failing', () => {
    const out = IdeaCreate.parse({
      title: 'x',
      cat: 'nope',
      cost: 9,
      url: 'javascript:alert(1)',
      thumb: 'http://insecure.example/a.jpg',
      video_id: 'abc',
      source: 'myspace',
    });
    expect(out).toMatchObject({ cat: 'activities', cost: 2, url: null, thumb: null, video_id: null, source: null });
  });
  it('keeps valid values and truncates long text', () => {
    const out = IdeaCreate.parse({
      title: 'x',
      cat: 'travel',
      cost: '3',
      note: 'a'.repeat(500),
      url: 'https://t.co/x',
    });
    expect(out.cat).toBe('travel');
    expect(out.cost).toBe(3);
    expect(out.note).toHaveLength(300);
    expect(out.url).toBe('https://t.co/x');
  });
  it('requires a title', () => {
    expect(IdeaCreate.safeParse({ title: '   ' }).success).toBe(false);
    expect(IdeaCreate.safeParse({}).success).toBe(false);
  });
});

describe('IdeaPatch', () => {
  it('only contains the fields sent', () => {
    expect(IdeaPatch.parse({ fav: true })).toEqual({ fav: true });
    expect(IdeaPatch.parse({ done: true, done_at: '2026-11-27T18:00:00.000Z' })).toEqual({
      done: true,
      done_at: '2026-11-27T18:00:00.000Z',
    });
  });
  it('rejects invalid or empty updates', () => {
    expect(IdeaPatch.safeParse({ cat: 'nope' }).success).toBe(false);
    expect(IdeaPatch.safeParse({ cost: 4 }).success).toBe(false);
    expect(IdeaPatch.safeParse({ title: '' }).success).toBe(false);
    expect(IdeaPatch.safeParse({}).success).toBe(false);
  });
});

describe('ModelIdea', () => {
  it('accepts a model reply and fixes small mistakes', () => {
    expect(ModelIdea.parse({ title: 'Sushi', cat: 'food', cost: 5, note: 'n' })).toEqual({
      title: 'Sushi',
      cat: 'activities',
      cost: 2,
      note: 'n',
      location: '',
    });
  });
});
