// ─── Mermaid diagram rendering & Fullscreen Modal Viewer ──────────────────
// Self-hosted, pinned Mermaid 11 ESM bundle (public/vendor/mermaid-11.12.2/).
// Loaded lazily on the first "Show Diagram" click; no CDN and no runtime
// inline <script> injection (strict CSP). The opened modal supports:
//  - Smooth pan & drag (touch/pointer)
//  - Mousewheel zoom (centered at cursor)
//  - Touch pinch-to-zoom
//  - Zoom in (+), Zoom out (-), Reset (1:1), Fit to screen
//  - Esc key or backdrop click to close

(function () {
  let mermaidReady = null;

  function loadMermaid() {
    if (mermaidReady) return mermaidReady;
    // `@vite-ignore` keeps the bundler from rewriting this runtime URL;
    // the chunk imports inside the bundle resolve relative to the served
    // vendor path.
    const mermaidUrl = '/vendor/mermaid-11.12.2/esm/mermaid.esm.min.mjs';
    mermaidReady = import(/* @vite-ignore */ mermaidUrl).then(function (mod) {
      const mermaid = mod.default || mod;
      mermaid.initialize({
        startOnLoad: false,
        theme: 'dark',
        securityLevel: 'strict',
        htmlLabels: false,
        themeVariables: {
          background: '#0B132B',
          primaryColor: '#1C2541',
          primaryTextColor: '#E2E8F0',
          primaryBorderColor: '#334155',
          lineColor: '#94A3B8',
          secondaryColor: '#1E293B',
          tertiaryColor: '#0EA5E9',
          edgeLabelBackground: '#1C2541',
          clusterBkg: '#1C2541',
          titleColor: '#F59E0B',
          attributeBackgroundColorEven: '#1C2541',
          attributeBackgroundColorOdd: '#0B132B',
        },
        fontFamily: '"Fira Code", "Space Grotesk", monospace',
        c4: { diagramMarginY: 30 },
      });
      return mermaid;
    });
    return mermaidReady;
  }

  let diagramSeq = 0;
  let modalEl = null;
  let titleEl = null;
  let scaleBadge = null;
  let viewportEl = null;
  let contentEl = null;
  let loadingEl = null;
  let activeSvg = null;

  // Transform state
  let scale = 1;
  let translateX = 0;
  let translateY = 0;

  function updateTransform() {
    if (!contentEl) return;
    contentEl.style.transform =
      'translate(calc(-50% + ' +
      translateX +
      'px), calc(-50% + ' +
      translateY +
      'px)) scale(' +
      scale +
      ')';
    if (scaleBadge) {
      scaleBadge.textContent = Math.round(scale * 100) + '%';
    }
  }

  function zoomBy(factor) {
    scale = Math.min(Math.max(Number((scale * factor).toFixed(2)), 0.15), 6.0);
    updateTransform();
  }

  function getSvgIntrinsicDimensions(svg) {
    if (!svg) return { width: 800, height: 600 };

    // 1. Check viewBox attribute
    const vbAttr = svg.getAttribute('viewBox');
    if (vbAttr) {
      const parts = vbAttr
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
        return { width: parts[2], height: parts[3] };
      }
    }

    // 2. Check viewBox DOM property
    if (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width > 0) {
      return {
        width: svg.viewBox.baseVal.width,
        height: svg.viewBox.baseVal.height,
      };
    }

    // 3. Check getBBox
    try {
      const bbox = svg.getBBox();
      if (bbox && bbox.width > 0 && bbox.height > 0) {
        return { width: bbox.width, height: bbox.height };
      }
    } catch {
      /* ignore */
    }

    // 4. Fallback to width/height attributes or getBoundingClientRect
    const w = parseFloat(svg.getAttribute('width')) || svg.clientWidth || 800;
    const h = parseFloat(svg.getAttribute('height')) || svg.clientHeight || 600;
    return { width: w, height: h };
  }

  function fitDiagram() {
    if (!activeSvg || !viewportEl) return;
    const vpRect = viewportEl.getBoundingClientRect();
    const dims = getSvgIntrinsicDimensions(activeSvg);
    const svgW = dims.width;
    const svgH = dims.height;

    // Apply intrinsic dimensions to SVG element so it scales smoothly
    activeSvg.style.width = svgW + 'px';
    activeSvg.style.height = svgH + 'px';
    activeSvg.style.maxWidth = 'none';
    activeSvg.style.maxHeight = 'none';

    // Margins around the diagram inside the viewport
    const padX = 48;
    const padY = 48;
    const availW = Math.max(vpRect.width - padX, 100);
    const availH = Math.max(vpRect.height - padY, 100);

    // Calculate scale to consume maximum viewport space (either full width or full height)
    const fitScale = Math.min(availW / svgW, availH / svgH);
    scale = Math.min(Math.max(Number(fitScale.toFixed(2)), 0.1), 10.0);
    translateX = 0;
    translateY = 0;
    updateTransform();
  }

  function resetDiagram() {
    scale = 1;
    translateX = 0;
    translateY = 0;
    updateTransform();
  }

  function createModal() {
    if (modalEl) return;

    modalEl = document.createElement('div');
    modalEl.className = 'diagram-modal';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-label', 'Diagram Viewer');

    const dialog = document.createElement('div');
    dialog.className = 'diagram-modal-dialog';

    // Header
    const header = document.createElement('div');
    header.className = 'diagram-modal-header';

    titleEl = document.createElement('div');
    titleEl.className = 'diagram-modal-title';
    titleEl.textContent = 'Diagram Viewer';
    header.appendChild(titleEl);

    const controls = document.createElement('div');
    controls.className = 'diagram-modal-controls';

    const btnZoomOut = document.createElement('button');
    btnZoomOut.type = 'button';
    btnZoomOut.className = 'diagram-icon-btn';
    btnZoomOut.title = 'Zoom out (−)';
    btnZoomOut.textContent = '−';
    btnZoomOut.addEventListener('click', function () {
      zoomBy(0.8);
    });
    controls.appendChild(btnZoomOut);

    scaleBadge = document.createElement('span');
    scaleBadge.className = 'diagram-modal-scale-badge';
    scaleBadge.textContent = '100%';
    scaleBadge.title = 'Click to reset to 100%';
    scaleBadge.style.cursor = 'pointer';
    scaleBadge.addEventListener('click', resetDiagram);
    controls.appendChild(scaleBadge);

    const btnZoomIn = document.createElement('button');
    btnZoomIn.type = 'button';
    btnZoomIn.className = 'diagram-icon-btn';
    btnZoomIn.title = 'Zoom in (+)';
    btnZoomIn.textContent = '+';
    btnZoomIn.addEventListener('click', function () {
      zoomBy(1.25);
    });
    controls.appendChild(btnZoomIn);

    const btnFit = document.createElement('button');
    btnFit.type = 'button';
    btnFit.className = 'diagram-icon-btn';
    btnFit.title = 'Fit diagram to screen';
    btnFit.textContent = 'Fit';
    btnFit.addEventListener('click', fitDiagram);
    controls.appendChild(btnFit);

    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = 'diagram-icon-btn';
    btnClose.title = 'Close (Esc)';
    btnClose.textContent = '✕';
    btnClose.addEventListener('click', closeModal);
    controls.appendChild(btnClose);

    header.appendChild(controls);
    dialog.appendChild(header);

    // Viewport
    viewportEl = document.createElement('div');
    viewportEl.className = 'diagram-modal-viewport';

    contentEl = document.createElement('div');
    contentEl.className = 'diagram-modal-content';
    viewportEl.appendChild(contentEl);

    loadingEl = document.createElement('div');
    loadingEl.className = 'diagram-modal-loading';
    loadingEl.textContent = 'Rendering diagram…';
    viewportEl.appendChild(loadingEl);

    const hints = document.createElement('div');
    hints.className = 'diagram-modal-hints';
    hints.textContent = 'Drag to pan • Scroll to zoom • Esc to close';
    viewportEl.appendChild(hints);

    dialog.appendChild(viewportEl);
    modalEl.appendChild(dialog);
    document.body.appendChild(modalEl);

    // Backdrop click to close
    modalEl.addEventListener('click', function (e) {
      if (e.target === modalEl) closeModal();
    });

    // Keyboard navigation
    window.addEventListener('keydown', function (e) {
      if (!modalEl || !modalEl.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        closeModal();
      } else if (e.key === '+' || e.key === '=') {
        zoomBy(1.2);
      } else if (e.key === '-' || e.key === '_') {
        zoomBy(0.8);
      } else if (e.key === '0') {
        resetDiagram();
      }
    });

    // ── Pan & Drag Engine ──
    let isPanning = false;
    let startX = 0;
    let startY = 0;
    let initX = 0;
    let initY = 0;
    const activePointers = new Map();
    let initialDistance = 0;
    let initialScale = 1;

    viewportEl.addEventListener('pointerdown', function (e) {
      activePointers.set(e.pointerId, e);
      if (activePointers.size === 1) {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        isPanning = true;
        startX = e.clientX;
        startY = e.clientY;
        initX = translateX;
        initY = translateY;
        viewportEl.classList.add('is-panning');
        try {
          viewportEl.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      } else if (activePointers.size === 2) {
        isPanning = false;
        viewportEl.classList.remove('is-panning');
        const pts = Array.from(activePointers.values());
        initialDistance = Math.hypot(
          pts[0].clientX - pts[1].clientX,
          pts[0].clientY - pts[1].clientY,
        );
        initialScale = scale;
      }
    });

    viewportEl.addEventListener('pointermove', function (e) {
      activePointers.set(e.pointerId, e);
      if (activePointers.size === 2 && initialDistance > 0) {
        const pts = Array.from(activePointers.values());
        const currentDist = Math.hypot(
          pts[0].clientX - pts[1].clientX,
          pts[0].clientY - pts[1].clientY,
        );
        const factor = currentDist / initialDistance;
        scale = Math.min(Math.max(Number((initialScale * factor).toFixed(2)), 0.15), 6.0);
        updateTransform();
        return;
      }

      if (!isPanning) return;
      translateX = initX + (e.clientX - startX);
      translateY = initY + (e.clientY - startY);
      updateTransform();
    });

    function handlePointerEnd(e) {
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) {
        isPanning = false;
        viewportEl.classList.remove('is-panning');
        try {
          viewportEl.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      } else if (activePointers.size === 1) {
        const remaining = Array.from(activePointers.values())[0];
        startX = remaining.clientX;
        startY = remaining.clientY;
        initX = translateX;
        initY = translateY;
        isPanning = true;
      }
    }

    viewportEl.addEventListener('pointerup', handlePointerEnd);
    viewportEl.addEventListener('pointercancel', handlePointerEnd);

    // ── Mousewheel Zoom ──
    viewportEl.addEventListener(
      'wheel',
      function (e) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 0.87;
        scale = Math.min(Math.max(Number((scale * factor).toFixed(2)), 0.15), 6.0);
        updateTransform();
      },
      { passive: false },
    );
  }

  let lastActiveTrigger = null;

  function openModal(triggerBtn) {
    lastActiveTrigger = triggerBtn || null;
    createModal();
    modalEl.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove('is-open');
    document.body.style.overflow = '';
    if (lastActiveTrigger && typeof lastActiveTrigger.focus === 'function') {
      try {
        lastActiveTrigger.focus();
      } catch {
        /* ignore */
      }
    }
  }

  // Re-fit diagram if viewport resizes while modal is active
  window.addEventListener('resize', function () {
    if (modalEl && modalEl.classList.contains('is-open')) {
      fitDiagram();
    }
  });

  // Listen to diagram:open dispatched by "Show Diagram" button
  document.addEventListener('diagram:open', function (e) {
    const detail = (e && e.detail) || {};
    const pre = detail.pre;
    const lang = detail.lang || 'mermaid';
    const triggerBtn = detail.triggerBtn;

    if (!pre) return;
    const rawCode = (pre.dataset.diagramCode || pre.textContent || '').trim();

    if (triggerBtn) {
      triggerBtn.textContent = 'Loading…';
      triggerBtn.disabled = true;
    }

    openModal(triggerBtn);
    contentEl.innerHTML = '';
    loadingEl.style.display = 'flex';

    // Extract title if present in diagram text
    const titleMatch = rawCode.match(/^title\s+(.+)$/m);
    const label = titleMatch
      ? 'DIAGRAM // ' + titleMatch[1].trim()
      : 'DIAGRAM VIEWER // ' + lang.toUpperCase();
    if (titleEl) titleEl.textContent = label;

    loadMermaid()
      .then(function (mermaid) {
        const id = 'diagram-modal-' + ++diagramSeq;
        return mermaid.render(id, rawCode);
      })
      .then(function (result) {
        loadingEl.style.display = 'none';
        contentEl.innerHTML = result.svg;
        activeSvg = contentEl.querySelector('svg');
        fitDiagram();

        if (triggerBtn) {
          triggerBtn.textContent = 'Show Diagram';
          triggerBtn.disabled = false;
        }
      })
      .catch(function (err) {
        loadingEl.style.display = 'none';
        closeModal();
        if (triggerBtn) {
          triggerBtn.textContent = 'Show Diagram';
          triggerBtn.disabled = false;
        }
        document.dispatchEvent(
          new CustomEvent('toast:show', {
            detail: 'Diagram rendering failed — check the console',
          }),
        );
        console.error('[diagram-modal] render error:', err);
      });
  });
})();
