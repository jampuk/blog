/**
 * Shared consent-mode helpers.
 *
 * The key is read by the main-thread GA4 Consent Mode v2 bootstrap before the
 * first GA4 hit, and by the consent banner when a choice is stored.
 */
export const CONSENT_STORAGE_KEY = 'jampuk-read-consent';

/** Event the footer "Cookie settings" control dispatches to re-open the banner. */
export const CONSENT_EVENT = 'jampuk:consent-request';
