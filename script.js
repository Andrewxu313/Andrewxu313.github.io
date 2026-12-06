/* ==========================================================================
   Tairan Xu — Personal Homepage Interactions
   Critically-damped spring nav indicator, origin-aware BibTeX drawers,
   blur-masked copy feedback, and swipe-to-dismiss toast with momentum.
   ========================================================================== */

(function () {
  'use strict';

  var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function prefersReducedMotion() {
    return reducedMotionQuery.matches;
  }

  /* ------------------------------------------------------------------------
     1. Theme toggle (respects system preference; persists manual override)
     ------------------------------------------------------------------------ */
  var themeToggle = document.querySelector('[data-theme-toggle]');
  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var root = document.documentElement;
      var current = root.getAttribute('data-theme');
      var isDark;
      if (current === 'dark') {
        isDark = true;
      } else if (current === 'light') {
        isDark = false;
      } else {
        isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
      var next = isDark ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try {
        localStorage.setItem('theme-preference', next);
      } catch (e) {}
      showToast(next === 'dark' ? 'Dark appearance' : 'Light appearance');
    });
  }

  /* ------------------------------------------------------------------------
     2. Critically-damped spring indicator for floating nav pill
        (apple-design §3 Interruptibility & §4 Springs: damping = 1.0, response = 0.28s)
     ------------------------------------------------------------------------ */
  var navContainer = document.querySelector('[data-nav-links]');
  var navPill = document.querySelector('[data-nav-pill]');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link'));

  if (navContainer && navPill && navLinks.length > 0) {
    var pillState = {
      x: 0,
      w: 0,
      vx: 0,
      vw: 0,
      targetX: 0,
      targetW: 0,
      initialized: false,
      rafId: null,
      lastTime: 0,
    };

    var RESPONSE = 0.26; // seconds — snappy critically damped Apple spring
    var OMEGA = (2 * Math.PI) / RESPONSE;

    function measureLink(link) {
      var containerRect = navContainer.getBoundingClientRect();
      var rect = link.getBoundingClientRect();
      return {
        x: rect.left - containerRect.left,
        w: rect.width,
      };
    }

    function applyPill() {
      navPill.style.transform = 'translateX(' + pillState.x.toFixed(2) + 'px)';
      navPill.style.width = pillState.w.toFixed(2) + 'px';
      navPill.style.opacity = '1';
    }

    function stepSpring(now) {
      var dt = Math.min((now - pillState.lastTime) / 1000, 0.05);
      pillState.lastTime = now;

      // Exact critically-damped spring integration (damping ratio = 1.0, zero overshoot)
      var decay = Math.exp(-OMEGA * dt);

      var dx = pillState.x - pillState.targetX;
      var newX = pillState.targetX + (dx + (pillState.vx + OMEGA * dx) * dt) * decay;
      pillState.vx = (pillState.vx - OMEGA * (pillState.vx + OMEGA * dx) * dt) * decay;
      pillState.x = newX;

      var dw = pillState.w - pillState.targetW;
      var newW = pillState.targetW + (dw + (pillState.vw + OMEGA * dw) * dt) * decay;
      pillState.vw = (pillState.vw - OMEGA * (pillState.vw + OMEGA * dw) * dt) * decay;
      pillState.w = newW;

      applyPill();

      var settled =
        Math.abs(pillState.x - pillState.targetX) < 0.2 &&
        Math.abs(pillState.w - pillState.targetW) < 0.2 &&
        Math.abs(pillState.vx) < 0.5 &&
        Math.abs(pillState.vw) < 0.5;

      if (settled) {
        pillState.x = pillState.targetX;
        pillState.w = pillState.targetW;
        pillState.vx = 0;
        pillState.vw = 0;
        applyPill();
        pillState.rafId = null;
      } else {
        pillState.rafId = requestAnimationFrame(stepSpring);
      }
    }

    function movePillTo(link, immediate) {
      var target = measureLink(link);
      pillState.targetX = target.x;
      pillState.targetW = target.w;

      if (!pillState.initialized || immediate || prefersReducedMotion()) {
        pillState.x = target.x;
        pillState.w = target.w;
        pillState.vx = 0;
        pillState.vw = 0;
        pillState.initialized = true;
        applyPill();
        return;
      }

      if (!pillState.rafId) {
        pillState.lastTime = performance.now();
        pillState.rafId = requestAnimationFrame(stepSpring);
      }
    }

    function setActiveSection(id) {
      var activeLink = null;
      navLinks.forEach(function (link) {
        var match = link.getAttribute('data-section') === id;
        link.classList.toggle('is-active', match);
        if (match) activeLink = link;
      });
      if (activeLink) movePillTo(activeLink, false);
    }

    // Initialize on load and keep aligned on resize
    var initialActive = navLinks.find(function (l) {
      return l.classList.contains('is-active');
    }) || navLinks[0];
    requestAnimationFrame(function () {
      movePillTo(initialActive, true);
    });

    window.addEventListener('resize', function () {
      var current = navLinks.find(function (l) {
        return l.classList.contains('is-active');
      });
      if (current) movePillTo(current, true);
    });

    // Click updates immediately (interrupts any in-flight spring smoothly)
    navLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        var sectionId = link.getAttribute('data-section');
        if (sectionId) setActiveSection(sectionId);
      });
    });

    // Scroll-spy via IntersectionObserver
    var sections = navLinks
      .map(function (link) {
        return document.getElementById(link.getAttribute('data-section'));
      })
      .filter(Boolean);

    if ('IntersectionObserver' in window && sections.length > 0) {
      var visibleRatios = {};
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            visibleRatios[entry.target.id] = entry.isIntersecting ? entry.intersectionRatio : 0;
          });

          // Prefer the section closest to the top of viewport among intersecting ones
          var bestId = null;
          var bestTop = Infinity;
          sections.forEach(function (sec) {
            if (visibleRatios[sec.id] > 0) {
              var top = Math.abs(sec.getBoundingClientRect().top - 96);
              if (top < bestTop) {
                bestTop = top;
                bestId = sec.id;
              }
            }
          });
          if (bestId) setActiveSection(bestId);
        },
        { rootMargin: '-18% 0px -55% 0px', threshold: [0, 0.25, 0.5, 0.75] }
      );
      sections.forEach(function (sec) {
        observer.observe(sec);
      });
    }
  }

  /* ------------------------------------------------------------------------
     3. BibTeX disclosure panels (asymmetric enter/exit timing, Escape to close)
     ------------------------------------------------------------------------ */
  var bibButtons = Array.prototype.slice.call(document.querySelectorAll('[data-bibtex-toggle]'));

  function closeBibPanel(btn, panel, instant) {
    btn.setAttribute('aria-expanded', 'false');
    if (instant || prefersReducedMotion()) {
      panel.classList.remove('is-open', 'is-closing');
      panel.hidden = true;
      return;
    }
    panel.classList.remove('is-open');
    panel.classList.add('is-closing');
    window.setTimeout(function () {
      if (btn.getAttribute('aria-expanded') === 'false') {
        panel.classList.remove('is-closing');
        panel.hidden = true;
      }
    }, 165);
  }

  function openBibPanel(btn, panel) {
    btn.setAttribute('aria-expanded', 'true');
    panel.classList.remove('is-closing');
    panel.hidden = false;
    // Trigger reflow so CSS transition enters cleanly from scale(0.985)
    void panel.offsetHeight;
    panel.classList.add('is-open');
  }

  bibButtons.forEach(function (btn) {
    var panelId = btn.getAttribute('data-bibtex-toggle');
    var panel = document.getElementById(panelId);
    if (!panel) return;

    btn.addEventListener('click', function () {
      var expanded = btn.getAttribute('aria-expanded') === 'true';
      if (expanded) {
        closeBibPanel(btn, panel, false);
      } else {
        openBibPanel(btn, panel);
      }
    });
  });

  // Keyboard Escape closes open BibTeX panels immediately (emil-design-eng: no animation on keyboard action)
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    bibButtons.forEach(function (btn) {
      if (btn.getAttribute('aria-expanded') === 'true') {
        var panel = document.getElementById(btn.getAttribute('data-bibtex-toggle'));
        if (panel) closeBibPanel(btn, panel, true);
      }
    });
  });

  /* ------------------------------------------------------------------------
     4. Clipboard copy with blur-masked label transition + toast
     ------------------------------------------------------------------------ */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }

  function swapButtonLabel(labelEl, nextText, restoreText) {
    if (!labelEl) return;
    if (prefersReducedMotion()) {
      labelEl.textContent = nextText;
      window.setTimeout(function () {
        labelEl.textContent = restoreText;
      }, 1800);
      return;
    }
    labelEl.classList.add('is-swapping');
    window.setTimeout(function () {
      labelEl.textContent = nextText;
      labelEl.classList.remove('is-swapping');
    }, 100);
    window.setTimeout(function () {
      labelEl.classList.add('is-swapping');
      window.setTimeout(function () {
        labelEl.textContent = restoreText;
        labelEl.classList.remove('is-swapping');
      }, 100);
    }, 1850);
  }

  document.querySelectorAll('[data-copy-email]').forEach(function (btn) {
    var email = btn.getAttribute('data-copy-email');
    var label = btn.querySelector('[data-copy-label]');
    var originalText = label ? label.textContent : btn.textContent;

    btn.addEventListener('click', function () {
      copyText(email)
        .then(function () {
          if (label) swapButtonLabel(label, 'Copied', originalText);
          showToast('Email copied: ' + email);
        })
        .catch(function () {
          showToast(email);
        });
    });
  });

  document.querySelectorAll('[data-copy-bibtex]').forEach(function (btn) {
    var codeId = btn.getAttribute('data-copy-bibtex');
    var codeEl = document.getElementById(codeId);
    if (!codeEl) return;

    btn.addEventListener('click', function () {
      copyText(codeEl.textContent.trim())
        .then(function () {
          swapButtonLabel(btn, 'Copied', 'Copy');
          showToast('BibTeX copied to clipboard');
        })
        .catch(function () {
          showToast('Unable to copy automatically');
        });
    });
  });

  /* ------------------------------------------------------------------------
     5. Swipe-to-dismiss Toast with 1:1 pointer tracking, rubber-banding,
        and velocity-based momentum dismissal (apple-design §2, §6, §9)
     ------------------------------------------------------------------------ */
  var toastEl = document.querySelector('[data-toast]');
  var toastMessageEl = document.querySelector('[data-toast-message]');
  var toastTimer = null;
  var toastHideTimer = null;

  function rubberband(overshoot, dimension) {
    var c = 0.45;
    return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
  }

  function hideToast(customY) {
    if (!toastEl) return;
    window.clearTimeout(toastTimer);
    toastEl.classList.remove('is-dragging', 'is-visible');
    if (typeof customY === 'number' && !prefersReducedMotion()) {
      toastEl.style.transform = 'translateY(' + customY + 'px) scale(0.96)';
    } else {
      toastEl.style.transform = '';
    }
    window.clearTimeout(toastHideTimer);
    toastHideTimer = window.setTimeout(function () {
      if (!toastEl.classList.contains('is-visible')) {
        toastEl.hidden = true;
        toastEl.style.transform = '';
      }
    }, 260);
  }

  function showToast(message) {
    if (!toastEl || !toastMessageEl) return;
    window.clearTimeout(toastTimer);
    window.clearTimeout(toastHideTimer);

    toastMessageEl.textContent = message;
    toastEl.hidden = false;
    toastEl.style.transform = '';
    toastEl.classList.remove('is-dragging');
    void toastEl.offsetHeight;
    toastEl.classList.add('is-visible');

    toastTimer = window.setTimeout(function () {
      hideToast();
    }, 2800);
  }

  if (toastEl) {
    var dragActive = false;
    var activePointerId = null;
    var startY = 0;
    var startTime = 0;
    var lastDeltaY = 0;

    toastEl.addEventListener('pointerdown', function (e) {
      if (dragActive || prefersReducedMotion()) return;
      dragActive = true;
      activePointerId = e.pointerId;
      startY = e.clientY;
      startTime = performance.now();
      lastDeltaY = 0;
      window.clearTimeout(toastTimer);
      toastEl.setPointerCapture(e.pointerId);
      toastEl.classList.add('is-dragging');
    });

    toastEl.addEventListener('pointermove', function (e) {
      if (!dragActive || e.pointerId !== activePointerId) return;
      var rawDelta = e.clientY - startY;
      // Downward tracks 1:1; upward rubber-bands with progressive friction
      lastDeltaY = rawDelta < 0 ? rubberband(rawDelta, 44) : rawDelta;
      toastEl.style.transform = 'translateY(' + lastDeltaY.toFixed(1) + 'px)';
    });

    function finishDrag(e) {
      if (!dragActive || e.pointerId !== activePointerId) return;
      dragActive = false;
      activePointerId = null;
      toastEl.classList.remove('is-dragging');

      var elapsed = Math.max(performance.now() - startTime, 1);
      var velocity = lastDeltaY / elapsed; // px/ms

      // Momentum-based dismissal (emil-design-eng: distance >= 24px OR velocity > 0.11 px/ms)
      if (lastDeltaY >= 24 || velocity > 0.11) {
        hideToast(Math.max(lastDeltaY + 28, 42));
      } else {
        toastEl.style.transform = '';
        toastTimer = window.setTimeout(function () {
          hideToast();
        }, 2000);
      }
    }

    toastEl.addEventListener('pointerup', finishDrag);
    toastEl.addEventListener('pointercancel', finishDrag);

    // Pause dismissal timer when tab is hidden (Sonner principle #4)
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        window.clearTimeout(toastTimer);
      } else if (toastEl.classList.contains('is-visible')) {
        toastTimer = window.setTimeout(function () {
          hideToast();
        }, 1600);
      }
    });
  }
})();
