import { describe, expect, it } from 'vitest';
import { assertPublicUrl, metaTag } from '@/lib/server/link-meta';

describe('assertPublicUrl', () => {
  it.each(['https://www.tiktok.com/@a/video/1', 'https://example.co.uk/page', 'http://93.184.216.34/'])(
    'allows %s',
    (u) => expect(() => assertPublicUrl(u)).not.toThrow(),
  );
  it.each([
    'http://localhost:3000',
    'http://127.0.0.1/',
    'http://10.0.0.5/',
    'http://192.168.1.1/',
    'http://172.20.0.1/',
    'http://169.254.169.254/latest/meta-data',
    'http://[::1]/',
    'http://intranet/',
    'http://printer.local/',
    'ftp://example.com/file',
    'not a url',
  ])('blocks %s', (u) => expect(() => assertPublicUrl(u)).toThrow());
});

describe('metaTag', () => {
  it('reads Open Graph tags in either attribute order', () => {
    const html = `<meta property="og:title" content="Tom &amp; Jerry's"><meta content="https://x/y.jpg" property="og:image">`;
    expect(metaTag(html, 'og:title')).toBe("Tom & Jerry's");
    expect(metaTag(html, 'og:image')).toBe('https://x/y.jpg');
    expect(metaTag(html, 'og:description')).toBe('');
  });
});
