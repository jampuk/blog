/**
 * Main-thread gtag shim (externalized for strict CSP; no `is:inline`).
 *
 * Main-thread calls (the consent banner, cross-site banner) push commands
 * into `window.dataLayer`, which Google `gtag.js` reads.
 */
window.dataLayer = window.dataLayer || [];
window.gtag =
  window.gtag ||
  function () {
    window.dataLayer.push(arguments);
  };
