/**
 * Frontend Worker — runs only when a request matches no file in dist/.
 * Missing build and media files get an uncacheable 404; every other path gets
 * the app's index.html so React Router can handle it. Files that exist are
 * served by Cloudflare directly, with the headers in public/_headers.
 */
const FILE_PATH = /^\/(assets|static)\//;
const NOINDEX_PATH = /^\/(admin|tests)(\/|$)/;

export const isMissingFile = (pathname) => FILE_PATH.test(pathname);

// _headers does not apply to Worker responses, so its /* rule is repeated here
export const pageHeaders = (pathname) => ({
  'Cache-Control': 'public, max-age=0, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  ...(NOINDEX_PATH.test(pathname) && { 'X-Robots-Tag': 'noindex' }),
});

const notFound = () =>
  new Response('Not found', {
    status: 404,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (isMissingFile(url.pathname)) return notFound();

    // "/" and not "/index.html", which Cloudflare redirects to "/"
    const page = await env.ASSETS.fetch(new Request(new URL('/', url), request));
    const response = new Response(page.body, page);
    Object.entries(pageHeaders(url.pathname)).forEach(([name, value]) =>
      response.headers.set(name, value),
    );
    return response;
  },
};
