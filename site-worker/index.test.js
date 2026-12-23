/**
 * Frontend Worker tests — uncacheable 404s for missing files, and the app
 * shell with the right headers for every other path.
 * @vitest-environment node
 */
import { describe, expect, it, vi } from 'vitest';
import worker, { isMissingFile, pageHeaders } from './index';

const get = async (path, page = new Response('<html>', { headers: { ETag: '"a"' } })) => {
  const ASSETS = { fetch: vi.fn(async () => page) };
  const request = new Request(`https://arczpng.com${path}`, {
    headers: { 'If-None-Match': '"a"' },
  });
  return { response: await worker.fetch(request, { ASSETS }), ASSETS };
};

describe('isMissingFile', () => {
  it.each([
    ['/assets/old-chunk.js', true],
    ['/static/models/x.glb', true],
    ['/assets', false],
    ['/assets-guide', false],
    ['/experience/static', false],
  ])('%s -> %s', (path, expected) => {
    expect(isMissingFile(path)).toBe(expected);
  });
});

describe('pageHeaders', () => {
  it.each(['/admin', '/admin/', '/admin/users/1', '/tests', '/tests/'])(
    'marks %s noindex',
    (path) => expect(pageHeaders(path)['X-Robots-Tag']).toBe('noindex'),
  );

  it.each(['/homepage', '/administrator', '/experience/tests'])(
    'leaves %s indexable',
    (path) => expect(pageHeaders(path)).not.toHaveProperty('X-Robots-Tag'),
  );
});

describe('fetch', () => {
  it('returns an uncacheable 404 for a missing file without loading the app', async () => {
    const { response, ASSETS } = await get('/assets/old-chunk.js');

    expect(response.status).toBe(404);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.text()).not.toContain('<html>');
    expect(ASSETS.fetch).not.toHaveBeenCalled();
  });

  it('serves the app shell for a client-side route', async () => {
    const { response, ASSETS } = await get('/homepage?debug=true');

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
    expect(await response.text()).toBe('<html>');
    expect(ASSETS.fetch.mock.calls[0][0].url).toBe('https://arczpng.com/');
  });

  it('passes revalidation through, so an unchanged page stays a 304', async () => {
    const { response, ASSETS } = await get('/homepage', new Response(null, { status: 304 }));

    expect(ASSETS.fetch.mock.calls[0][0].headers.get('If-None-Match')).toBe('"a"');
    expect(response.status).toBe(304);
  });
});
