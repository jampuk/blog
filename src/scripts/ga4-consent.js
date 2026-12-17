/**
 * GA4 Consent Mode v2 bootstrap (externalized; no `is:inline`, no `define:vars`,
 * no generated inline script). The gtag shim is merged into this module (below)
 * so its execution cannot be reordered ahead of the shim: calls queue into
 * `window.dataLayer` until Google `gtag.js` loads and drains them. Consent
 * defaults + stored choice are sent before `config`.
 */
import { CONSENT_STORAGE_KEY } from '@lib/consent';

// Main-thread gtag shim: page code (consent banner, cross-site banner) calls
// `window.gtag` before `gtag.js` loads; queue those calls in `dataLayer`.
// Guarded so a real `gtag` from an already-loaded `gtag.js` is kept.
window.dataLayer = window.dataLayer || [];
window.gtag =
  window.gtag ||
  function () {
    window.dataLayer.push(arguments);
  };

const GTAG_SCRIPT_SELECTOR = 'script[src^="https://www.googletagmanager.com/gtag/js?id="]';

function readGaId() {
  const script = document.querySelector(GTAG_SCRIPT_SELECTOR);
  const src = script && script.getAttribute('src');
  if (!src) return '';

  try {
    return new URL(src, window.location.href).searchParams.get('id') || '';
  } catch {
    return '';
  }
}

const GA_ID = readGaId();

if (GA_ID) {
  // Global default: granted
  window.gtag('consent', 'default', {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted',
    analytics_storage: 'granted',
    functionality_storage: 'granted',
    security_storage: 'granted',
    wait_for_update: 500,
  });

  // Restricted default for EEA / UK until explicit consent
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    wait_for_update: 500,
    region: ['EEA', 'UK'],
  });

  // Apply a stored decision (if any) before config.
  let stored = null;
  try {
    stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }

  if (stored === 'granted' || stored === 'denied') {
    window.gtag('consent', 'update', {
      ad_storage: stored,
      ad_user_data: stored,
      ad_personalization: stored,
      analytics_storage: stored,
    });
  }

  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
}
