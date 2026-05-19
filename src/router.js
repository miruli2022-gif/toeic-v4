/**
 * Simple hash-based SPA router
 */

const routes = {};
let currentCleanup = null;

/** Register a route: path → renderFn(container, params) */
export function route(path, renderFn) {
  routes[path] = renderFn;
}

/** Navigate to a hash path */
export function navigate(path) {
  window.location.hash = path;
}

/** Parse current hash into { path, params } */
function parseHash() {
  const hash = window.location.hash.slice(1) || '/';
  const [path, qs] = hash.split('?');
  const params = {};
  if (qs) {
    for (const pair of qs.split('&')) {
      const [k, v] = pair.split('=');
      params[decodeURIComponent(k)] = decodeURIComponent(v || '');
    }
  }
  return { path: path || '/', params };
}

/** Start the router */
export function startRouter(containerId = 'app') {
  const container = document.getElementById(containerId);

  function render() {
    // Cleanup previous page
    if (currentCleanup) {
      currentCleanup();
      currentCleanup = null;
    }

    const { path, params } = parseHash();
    const renderFn = routes[path] || routes['/'];

    if (renderFn) {
      const cleanup = renderFn(container, params);
      if (typeof cleanup === 'function') {
        currentCleanup = cleanup;
      }
    } else {
      container.innerHTML = '<div class="wrap"><h2>404</h2><p>Page not found</p></div>';
    }
  }

  window.addEventListener('hashchange', render);
  render(); // initial render
}
