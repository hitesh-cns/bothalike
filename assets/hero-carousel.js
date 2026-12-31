/* ==============================================
   HERO CAROUSEL — home hero banner blocks
   Loaded by sections/hero-banner.liquid.

   - Slides are stacked in one grid cell. Only the outgoing and incoming
     slides move, so the loop never has to jump back and needs no clones.
   - Safe to run repeatedly: section-reinit.js re-runs section scripts in
     the theme editor, and each hero is only set up once.
   ============================================== */
(function () {
  'use strict';

  if (window.HeroCarousel) {
    window.HeroCarousel.initAll();
    return;
  }

  var MOVE_MS = 700; // keep in step with the .hero-slide.is-moving transition in theme.css
  var instances = [];
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* Shrinks a banner's text only when it cannot fit the available height,
     e.g. long text on a small phone or a phone held sideways. The heading
     shrinks first; the whole block, buttons included, only as a last resort. */
  function fitText(root) {
    root.querySelectorAll('.hero-text-block').forEach(function (block) {
      var content = block.parentElement;
      var heading = block.querySelector('.hero-heading');
      block.style.zoom = '';
      if (heading) heading.style.fontSize = '';

      function fits(zoom) {
        var contentStyle = getComputedStyle(content);
        var rootStyle = getComputedStyle(root);
        var room = root.clientHeight -
          parseFloat(contentStyle.paddingTop) - parseFloat(contentStyle.paddingBottom) -
          parseFloat(rootStyle.paddingTop) - parseFloat(rootStyle.paddingBottom);
        return block.offsetHeight * zoom <= room + 1;
      }

      if (heading) {
        var size = parseFloat(getComputedStyle(heading).fontSize);
        while (size > 24 && !fits(1)) {
          size = Math.max(24, size - 2);
          heading.style.fontSize = size + 'px';
        }
      }
      var zoom = 1;
      while (zoom > 0.5 && !fits(zoom)) {
        zoom = Math.round((zoom - 0.05) * 100) / 100;
        block.style.zoom = zoom;
      }
    });
  }

  function create(root) {
    var ac = new AbortController();
    var slides = Array.prototype.slice.call(root.querySelectorAll('.hero-slide'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('.hero-carousel__dot'));
    var autoplay = root.dataset.autoplay === 'true';
    var delay = (parseFloat(root.dataset.speed) || 5) * 1000;
    var current = 0;
    var timer = null;
    var moveTimer = null;
    var paused = { hover: false, focus: false, touch: false, editor: false };

    function on(target, type, handler, options) {
      target.addEventListener(type, handler, Object.assign({ signal: ac.signal }, options));
    }

    /* Later images are lazy in the markup. Fetch the neighbours early so a
       banner is never blank while it slides in. */
    function prime() {
      if (document.readyState !== 'complete') return;
      [current + 1, current - 1].forEach(function (i) {
        var img = slides[(i + slides.length) % slides.length].querySelector('img');
        if (img) img.loading = 'eager';
      });
    }

    function settle() {
      clearTimeout(moveTimer);
      slides.forEach(function (slide, i) {
        var active = i === current;
        slide.classList.remove('is-moving');
        slide.style.transform = '';
        slide.classList.toggle('is-active', active);
        slide.inert = !active;
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
      });
      dots.forEach(function (dot, i) {
        dot.classList.toggle('is-active', i === current);
        if (i === current) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
    }

    function schedule() {
      clearTimeout(timer);
      var blocked = paused.hover || paused.focus || paused.touch || paused.editor;
      if (!autoplay || blocked || document.hidden || reducedMotion.matches || slides.length < 2) return;
      timer = setTimeout(function () { go(current + 1, 1); }, delay);
    }

    /* direction 1: new banner enters from the right. -1: from the left. */
    function go(index, direction) {
      var next = (index + slides.length) % slides.length;
      if (next === current) { schedule(); return; }
      settle(); // finish any move still running

      var from = slides[current];
      var to = slides[next];
      current = next;

      if (reducedMotion.matches) {
        settle();
      } else {
        to.style.transform = 'translateX(' + direction * 100 + '%)';
        to.classList.add('is-active');
        void to.offsetWidth; // apply the start position before animating
        from.classList.add('is-moving');
        to.classList.add('is-moving');
        from.style.transform = 'translateX(' + direction * -100 + '%)';
        to.style.transform = 'translateX(0)';
        moveTimer = setTimeout(settle, MOVE_MS + 50);
      }
      prime();
      schedule();
    }

    function setPaused(reason, value) {
      paused[reason] = value;
      schedule();
    }

    function fit() { fitText(root); }

    fit();
    on(window, 'resize', fit, { passive: true });
    on(window, 'load', fit);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { if (!ac.signal.aborted) fit(); });
    }

    if (slides.length > 1) {
      settle();
      prime();
      on(window, 'load', prime);

      on(root, 'click', function (e) {
        var arrow = e.target.closest('.hero-carousel__arrow');
        var dot = e.target.closest('.hero-carousel__dot');
        if (arrow) {
          var step = arrow.dataset.direction === 'prev' ? -1 : 1;
          go(current + step, step);
        } else if (dot) {
          var i = dots.indexOf(dot);
          go(i, i < current ? -1 : 1);
        }
      });

      /* Mouse only: touch screens fire a "hover" on tap that never ends. */
      on(root, 'pointerenter', function (e) { if (e.pointerType === 'mouse') setPaused('hover', true); });
      on(root, 'pointerleave', function (e) { if (e.pointerType === 'mouse') setPaused('hover', false); });
      on(root, 'focusin', function (e) { setPaused('focus', e.target.matches(':focus-visible')); });
      on(root, 'focusout', function (e) { if (!root.contains(e.relatedTarget)) setPaused('focus', false); });
      on(document, 'visibilitychange', schedule);
      on(reducedMotion, 'change', schedule);

      var startX = 0;
      var startY = 0;
      on(root, 'touchstart', function (e) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        setPaused('touch', true);
      }, { passive: true });
      on(root, 'touchend', function (e) {
        var dx = e.changedTouches[0].clientX - startX;
        var dy = e.changedTouches[0].clientY - startY;
        paused.touch = false;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        else schedule();
      }, { passive: true });
      on(root, 'touchcancel', function () { setPaused('touch', false); });

      /* Theme editor: show the banner being edited and hold it there. */
      on(root, 'shopify:block:select', function (e) {
        var i = slides.indexOf(e.target.closest('.hero-slide'));
        paused.editor = true;
        if (i > -1) { settle(); current = i; settle(); prime(); }
        schedule();
      });
      on(root, 'shopify:block:deselect', function () { setPaused('editor', false); });

      schedule();
    }

    return {
      root: root,
      destroy: function () {
        ac.abort();
        clearTimeout(timer);
        clearTimeout(moveTimer);
      }
    };
  }

  function initAll() {
    instances = instances.filter(function (instance) {
      if (document.contains(instance.root)) return true;
      instance.destroy();
      return false;
    });
    document.querySelectorAll('[data-hero]').forEach(function (root) {
      var ready = instances.some(function (instance) { return instance.root === root; });
      if (!ready) instances.push(create(root));
    });
  }

  window.HeroCarousel = { initAll: initAll };
  document.addEventListener('shopify:section:load', initAll);
  document.addEventListener('shopify:section:unload', function () { setTimeout(initAll, 0); });
  initAll();
})();
