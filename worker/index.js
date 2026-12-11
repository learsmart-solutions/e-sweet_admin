// The e'sweet API lives in its own Worker (e-sweet-backend). /api and
// everything under it goes there through the API service binding, unchanged:
// same URL, method, headers and body. The API checks that state-changing
// requests come from this site's own origin and sets the staff session
// cookie on this domain, so the browser treats it as part of the app (no
// CORS). Everything else is the app's files.
const isApi = (pathname) => pathname === "/api" || pathname.startsWith("/api/");

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (isApi(pathname)) return env.API.fetch(request);
    return env.ASSETS.fetch(request);
  },
};
