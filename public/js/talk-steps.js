/* Step through the build steps of a talk slide.
 *
 * A figure.talk-slide with data-steps="N" whose image is /path/name.jpg
 * gets frames /path/name-1.jpg ... /path/name-N.jpg and Prev/Next
 * controls. Without JavaScript the figure shows name.jpg, the final
 * build step. */
(function () {
  function setup(fig) {
    var n = parseInt(fig.getAttribute('data-steps'), 10);
    var link = fig.querySelector('a');
    var img = fig.querySelector('img');
    if (!n || !link || !img) return;
    var base = img.getAttribute('src').replace(/\.jpg$/, '');
    var alt = img.getAttribute('alt');
    var i = 1;

    var bar = document.createElement('div');
    bar.className = 'talk-steps';
    var prev = document.createElement('button');
    var next = document.createElement('button');
    var count = document.createElement('span');
    prev.type = next.type = 'button';
    prev.textContent = '← Prev';
    next.textContent = 'Next →';
    prev.setAttribute('aria-label', 'Previous build step');
    next.setAttribute('aria-label', 'Next build step');
    count.setAttribute('aria-live', 'polite');
    bar.appendChild(prev);
    bar.appendChild(count);
    bar.appendChild(next);
    fig.appendChild(bar);

    // Decode every frame before it is shown, so a swap never shows a
    // blank. Frames are fetched only when the slide nears the viewport.
    var frames = null;
    function load() {
      if (frames) return frames;
      frames = [];
      for (var k = 1; k <= n; k++) {
        var f = new Image();
        f.src = base + '-' + k + '.jpg';
        frames[k] = f.decode ? f.decode().catch(function () {}) : Promise.resolve();
      }
      return frames;
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { load(); io.disconnect(); }
      }, { rootMargin: '800px 0px' });
      io.observe(fig);
    }
    img.setAttribute('decoding', 'sync');
    var pending = 0;

    function show(j, first) {
      i = Math.max(1, Math.min(n, j));
      var src = base + '-' + i + '.jpg';
      var token = ++pending;
      if (first) {
        // The page's own lazy loading fetches step 1.
        img.setAttribute('src', src);
      } else {
        load()[i].then(function () {
          if (token !== pending) return;
          img.setAttribute('src', src);
        });
      }
      link.setAttribute('href', src);
      img.setAttribute('alt', alt + ' (build step ' + i + ' of ' + n + ')');
      count.textContent = i + ' / ' + n;
      prev.disabled = i === 1;
      next.disabled = i === n;
    }

    prev.addEventListener('click', function () { show(i - 1); });
    next.addEventListener('click', function () { show(i + 1); });
    link.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      show(i < n ? i + 1 : 1);
    });
    fig.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { show(i + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { show(i - 1); e.preventDefault(); }
    });
    show(1, true);
  }

  function init() {
    var figs = document.querySelectorAll('figure.talk-slide[data-steps]');
    for (var k = 0; k < figs.length; k++) setup(figs[k]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
