// Subscribe modal: opens from any [data-subscribe-trigger], exposes
// window.openSubscribeModal for other entry points (e.g. search zero-results),
// and copies the RSS feed URL from the modal.
//
// Kept as a separate module so Astro emits an external /_astro/*.js asset.
// The site runs a strict CSP (script-src 'self', no unsafe-inline), so the
// handler must never be inlined into the HTML.

(function () {
  const modal = document.getElementById('subscribe-modal');
  const panel = document.getElementById('subscribe-modal-panel');
  const btnClose = document.getElementById('btn-close-subscribe-modal');
  const btnCopy = document.getElementById('btn-copy-rss');
  const rssUrl = btnCopy ? btnCopy.getAttribute('data-rss-url') || '' : '';

  function openModal(e?: Event) {
    if (e) e.preventDefault();
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    void modal.offsetHeight;
    modal.classList.remove('opacity-0');
    if (panel) {
      panel.classList.remove('scale-95');
      panel.classList.add('scale-100');
    }
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.add('opacity-0');
    if (panel) {
      panel.classList.remove('scale-100');
      panel.classList.add('scale-95');
    }
    document.body.style.overflow = '';
    setTimeout(function () {
      modal.classList.remove('flex');
      modal.classList.add('hidden');
    }, 300);
  }

  if (btnClose) btnClose.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });
  }
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeModal();
  });

  function bindTriggers() {
    const triggers = document.querySelectorAll('[data-subscribe-trigger]');
    triggers.forEach(function (el) {
      if (el.getAttribute('data-subscribe-bound') === 'true') return;
      el.setAttribute('data-subscribe-bound', 'true');
      el.addEventListener('click', openModal);
    });
  }

  bindTriggers();

  if (btnCopy) {
    btnCopy.addEventListener('click', async function () {
      try {
        await navigator.clipboard.writeText(rssUrl);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = rssUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
        } catch {
          /* clipboard unavailable */
        }
        document.body.removeChild(ta);
      }
      document.dispatchEvent(
        new CustomEvent('toast:show', {
          detail: `Copied ${rssUrl} into clipboard`,
        }),
      );
    });
  }

  (window as Window & { openSubscribeModal?: typeof openModal }).openSubscribeModal = openModal;
})();
